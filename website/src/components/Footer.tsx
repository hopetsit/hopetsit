"use client";

import { bug0311 } from "@/lib/i18n/bug0311";
import Link from "@/components/SiteLink";
import { LogoWithText } from "./Logo";
import { PawMapCTA } from "./PawMapCTA";
import { MEMBER_PATH_667 } from "@/components/MemberNav667";
import { useAuth } from "@/lib/useAuth";
import { useYear677 } from "@/lib/year677";
import { useT } from "@/lib/i18n/LanguageProvider";
import { usePathname } from "next/navigation";
import { AD_PAGES_1011, stayOnForm1011 } from "./Header";
// 23/12/2026 — « Les PawPoints » et « Boutique » ont quitté le menu du haut (accord de Daniel) : ils vivent ici.
import { n668 } from "@/lib/i18n/nav668";
import { FOOTER_CITIES, FOOTER_POSTS, FOOTER_CITY_TXT, footerCityName } from "@/lib/footerCities3110";

// v402 — réseaux sociaux officiels HoPetSit (fournis par Daniel).
const SOCIALS: { label: string; href: string; icon: React.ReactNode }[] = [
  {
    label: "Instagram",
    href: "https://www.instagram.com/hopetsit/",
    icon: (
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth={2}>
        <rect x="3" y="3" width="18" height="18" rx="5" />
        <circle cx="12" cy="12" r="4" />
        <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
      </svg>
    ),
  },
  {
    label: "TikTok",
    href: "https://www.tiktok.com/@hopetsit",
    icon: (
      <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
        <path d="M16 3c.3 2.2 1.8 4 4 4.3V10c-1.5 0-2.9-.5-4-1.3V15a5.5 5.5 0 1 1-5.5-5.5c.3 0 .6 0 .9.08v2.7a2.8 2.8 0 1 0 1.9 2.6V3H16z" />
      </svg>
    ),
  },
  {
    label: "YouTube",
    href: "https://www.youtube.com/@HoPetSit/shorts",
    icon: (
      <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
        <path d="M21.6 7.2a2.5 2.5 0 0 0-1.8-1.8C18.2 5 12 5 12 5s-6.2 0-7.8.4A2.5 2.5 0 0 0 2.4 7.2 26 26 0 0 0 2 12a26 26 0 0 0 .4 4.8 2.5 2.5 0 0 0 1.8 1.8C5.8 19 12 19 12 19s6.2 0 7.8-.4a2.5 2.5 0 0 0 1.8-1.8A26 26 0 0 0 22 12a26 26 0 0 0-.4-4.8zM10 15V9l5 3-5 3z" />
      </svg>
    ),
  },
  {
    label: "Facebook",
    href: "https://www.facebook.com/people/Hopetsit/61590596619482/",
    icon: (
      <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
        <path d="M14 9h3V6h-3c-2.2 0-4 1.8-4 4v2H7v3h3v6h3v-6h2.5l.5-3H13v-2c0-.6.4-1 1-1z" />
      </svg>
    ),
  },
];

// 31/10 (LEO, étape 3 — décision BOB) — pied de page fr/en en 3 blocs : propriétaires · gardiens · HoPetSit,
// avec les deux actions en tête (« Publier ma demande », « Devenir gardien »). Tous les liens existants
// (SEO / maillage de GUS) sont conservés dans une rangée « Villes & guides ». Autres langues : inchangées.
const BLOCKS: Record<"fr" | "en", {
  owner: { title: string; cta: string; ctaHref: string; links: { href: string; label: string }[] };
  sitter: { title: string; cta: string; ctaHref: string; links: { href: string; label: string }[] };
  brand: { title: string; links: { href: string; label: string }[] };
  seo: string;
}> = {
  fr: {
    owner: { title: "Propriétaires", cta: "Publier ma demande", ctaHref: "/garde-animaux/paris", links: [
      { href: "/how-it-works", label: "Comment ça marche" }, { href: "/pricing", label: "Tarifs" }, { href: "/pawmap", label: "PawMap" }, { href: "/posts", label: "Mes candidats" },
      { href: "/pawpoints-guide", label: n668("fr", "x.pawpointsGuide") }, { href: "/boutique", label: n668("fr", "nav.store") } ] },
    sitter: { title: "Gardiens et promeneurs", cta: "Devenir gardien", ctaHref: "/devenir-petsitter", links: [
      { href: "/blog/devenir-pet-sitter-combien-ca-rapporte", label: "Combien ça rapporte ?" }, { href: "/download", label: "Télécharger l'app" }, { href: "/villes", label: "Toutes les villes" } ] },
    brand: { title: "HoPetSit", links: [
      { href: "/contact", label: "Contact" }, { href: "/faq", label: "FAQ" }, { href: "/terms", label: "Conditions d'utilisation" }, { href: "/privacy", label: "Confidentialité" },
      { href: "/refund", label: "Remboursements" }, { href: "/delete-account", label: "Supprimer mon compte" }, { href: "/imprint", label: "Mentions légales" }, { href: "/bug-report", label: "Signaler un bug" } ] },
    seo: "Villes & guides",
  },
  en: {
    owner: { title: "Pet owners", cta: "Post my request", ctaHref: "/pet-sitting/new-york", links: [
      { href: "/how-it-works", label: "How it works" }, { href: "/pricing", label: "Pricing" }, { href: "/pawmap", label: "PawMap" }, { href: "/posts", label: "My candidates" },
      { href: "/pawpoints-guide", label: n668("en", "x.pawpointsGuide") }, { href: "/boutique", label: n668("en", "nav.store") } ] },
    sitter: { title: "Sitters and walkers", cta: "Become a sitter", ctaHref: "/become-a-pet-sitter/new-york", links: [
      { href: "/become-a-pet-sitter/dallas", label: "Become a pet sitter in Dallas" }, { href: "/download", label: "Get the app" }, { href: "/villes", label: "All cities" } ] },
    brand: { title: "HoPetSit", links: [
      { href: "/contact", label: "Contact" }, { href: "/faq", label: "FAQ" }, { href: "/terms", label: "Terms of use" }, { href: "/privacy", label: "Privacy" },
      { href: "/refund", label: "Refunds" }, { href: "/delete-account", label: "Delete my account" }, { href: "/imprint", label: "Legal notice" }, { href: "/bug-report", label: "Report a bug" } ] },
    seo: "Cities & guides",
  },
};

export function Footer() {
  const { t, lang } = useT();
  const pathname1011 = usePathname();
  const onAdPage1011 = AD_PAGES_1011.includes((pathname1011 || "").replace(/\/$/, ""));
  const year = useYear677(); // 677 — toujours l'année en cours, même sur une page fabriquée l'an dernier
  const { user: user667 } = useAuth();
  const blocks = lang === "fr" || lang === "en" ? BLOCKS[lang] : null;

  const cols = [
    {
      title: t("footer_about"),
      links: [
        { href: "/how-it-works", label: t("nav_how") },
        { href: "/pricing",      label: t("nav_pricing") },
        { href: "/pawmap",       label: t("nav_pawmap") },
        // v560 — hub des 152 pages villes (SEO).
        { href: "/villes",       label: t("footer_cities") },
        { href: "/pawpoints-guide", label: n668(lang, "x.pawpointsGuide") },
        { href: "/boutique",     label: n668(lang, "nav.store") },
      ],
    },
    {
      title: t("footer_help"),
      links: [
        { href: "/faq",      label: t("nav_faq") },
        { href: "/contact",  label: t("nav_contact") },
        { href: "/download", label: t("nav_download") },
        // 03/11 — « Signaler un bug » (formulaire public → admin › Bugs).
        { href: "/bug-report", label: bug0311(lang).link },
      ],
    },
    {
      title: t("footer_legal"),
      links: [
        { href: "/terms",    label: t("footer_terms") },
        { href: "/privacy",  label: t("footer_privacy") },
        { href: "/delete-account", label: t("footer_delete_account") },
        { href: "/refund",   label: t("footer_refund") },
        { href: "/imprint",  label: t("footer_imprint") },
      ],
    },
    // v532 — SEO : maillage interne vers le blog et les pages villes
    // (libellés volontairement statiques : chaque page est monolingue).
    {
      title: "Guides",
      links: [
        { href: "/blog", label: "Blog" },
        // v577 — SEO (21/09/2026) : la page ou la publicite Paris envoie. Elle
        // n'avait qu'un seul lien entrant sur tout le site, depuis un article
        // de blog lui-meme pas indexe. Un lien de pied de page la rend
        // atteignable depuis les 223 pages deja indexees.
        { href: "/garde-animaux/paris", label: "Garde d'animaux à Paris" },
        // 26/10/2026 (Bob, semaine 44) : « devenir pet sitter » (sans ville) est
        // la requête la plus vue de la semaine côté recrutement (46
        // impressions/28 j) — la page n'existait pas avant cette semaine ; un
        // lien de pied de page la rend atteignable depuis les 223 pages déjà
        // indexées, comme pour /garde-animaux/paris en 21/09.
        { href: "/devenir-petsitter", label: "Devenir pet sitter" },
        // 29/09/2026 (LEO, retour de SAM) : /petsitter/paris et /petsitter/dallas
        // sont d'anciennes adresses (canonical vers les nouvelles) : le pied de
        // page pointe sur les pages canoniques. Push USA gratuit : les deux
        // pages Dallas (propriétaires + gardiens) et le hub des villes.
        { href: "/devenir-petsitter/paris", label: "Devenir pet sitter à Paris" },
        { href: "/petsitter/madrid", label: "Cuidador en Madrid" },
        // 03/12/2026 (GUS) — Seattle d'abord (priorité USA de Daniel, 29/11 ; pub gardiens sur /become-a-pet-sitter/seattle).
        { href: "/pet-sitting/seattle", label: "Pet sitters in Seattle" },
        { href: "/become-a-pet-sitter/seattle", label: "Become a pet sitter in Seattle" },
        { href: "/pet-sitting/dallas", label: "Pet sitters in Dallas" },
        { href: "/become-a-pet-sitter/dallas", label: "Become a pet sitter in Dallas" },
        // 02/11/2026 (Bob, semaine 45) : même logique que /devenir-petsitter le
        // 26/10 — hub national anglais relié depuis les pages déjà indexées.
        { href: "/become-a-pet-sitter", label: "Become a pet sitter" },
        // 09/11/2026 (Bob, semaine 46) : même logique, hubs allemand et
        // espagnol (priorité n° 2, 20/09 : Allemagne/Autriche/Suisse + Espagne).
        { href: "/tiersitter-werden", label: "Tiersitter werden" },
        { href: "/ser-cuidador-de-mascotas", label: "Ser cuidador de mascotas" },
        // 16/11/2026 (Bob, semaine 47) : même logique, hub italien (priorité
        // n° 3, 20/09 : Italie — villes déjà en ligne, seulement à relier).
        { href: "/diventare-pet-sitter", label: "Diventare pet sitter" },
        { href: "/custodia-animali", label: "Custodia animali" },
        // 01/10/2026 (SAM, demandé par BOB) : push USA gratuit, New York et
        // San Francisco reliés depuis toutes les pages déjà indexées.
        { href: "/pet-sitting/new-york", label: "Pet sitters in New York" },
        { href: "/pet-sitting/san-francisco", label: "Pet sitters in San Francisco" },
        // 07/12/2026 (Bob, semaine 50) : même logique que /become-a-pet-sitter
        // le 02/11 — hub national anglais côté propriétaire, relié depuis les
        // pages déjà indexées. « pet sitting » (sans ville) est la requête la
        // plus vue du rapport (1 806 affichages/28 j) et n'avait aucune page.
        { href: "/pet-sitting", label: "Find a pet sitter" },
        // 14/12/2026 (Bob, semaine 51) : même logique que /pet-sitting le
        // 07/12 — hub national côté propriétaire, en français cette fois.
        // « garde d'animaux » (sans ville) n'avait aucune page dédiée.
        { href: "/garde-animaux", label: "Garde d'animaux" },
      ],
    },
  ];

  // 667 — connecté, dans son espace (pages hors référencement) : un pied de page court. Les adresses utiles restent toutes ;
  // les villes et le blog restent au bas des pages publiques.
  if (user667 && MEMBER_PATH_667.test(pathname1011 || "")) {
    const links = [...(blocks ? blocks.brand.links : [...cols[1].links, ...cols[2].links])];
    return (
      <footer className="hps-footer" data-pied-court-667="">
        <div className="mx-auto max-w-5xl px-4 py-7">
          <ul className="flex flex-wrap items-center justify-center gap-x-5 gap-y-0">
            {links.map((l) => <li key={l.href}><Link href={l.href} className="inline-flex min-h-[44px] items-center text-[14px] font-semibold text-ink-muted hover:text-ink">{l.label}</Link></li>)}
          </ul>
          <p className="mt-2 text-center text-[13px] text-ink-muted">© {year} CARDELLI HERMANOS LIMITED · {t("footer_rights")}</p>
        </div>
      </footer>
    );
  }

  return (
    <footer className="hps-footer">
      <div className="mx-auto max-w-6xl px-4 py-12 max-md:pb-24">
        {blocks && (
          <div className="mb-10 grid grid-cols-1 gap-6 md:grid-cols-3" data-footer-3110={lang}>
            <div className="rounded-[26px] bg-white p-5 md:p-6">
              <h4 className="text-[16px] font-bold tracking-[-0.01em]" style={{ color: "#A82E06" }}>{blocks.owner.title}</h4>
              <Link href={onAdPage1011 ? "#publier" : blocks.owner.ctaHref} onClick={onAdPage1011 ? stayOnForm1011 : undefined} className="mt-3 block rounded-full px-5 py-3 text-center font-display text-[15px] font-bold text-white" style={{ background: "#C73210" }}>
                {blocks.owner.cta}
              </Link>
              <ul className="mt-3 space-y-0">
                {blocks.owner.links.map((l) => <li key={l.href}><Link href={l.href} className="flex min-h-[40px] items-center text-sm font-semibold text-ink hover:text-owner-dark">{l.label}</Link></li>)}
              </ul>
            </div>
            <div className="rounded-[26px] bg-white p-5 md:p-6">
              <h4 className="text-[16px] font-bold tracking-[-0.01em]" style={{ color: "#1B50CC" }}>{blocks.sitter.title}</h4>
              <Link href={blocks.sitter.ctaHref} className="mt-3 block rounded-full px-5 py-3 text-center font-display text-[15px] font-bold text-white" style={{ background: "#204FC4" }}>
                {blocks.sitter.cta}
              </Link>
              <ul className="mt-3 space-y-0">
                {blocks.sitter.links.map((l) => <li key={l.href}><Link href={l.href} className="flex min-h-[40px] items-center text-sm font-semibold text-ink hover:text-sitter-dark">{l.label}</Link></li>)}
              </ul>
            </div>
            <div className="rounded-[26px] bg-white p-5 md:p-6">
              <h4 className="text-[16px] font-bold tracking-[-0.01em]" style={{ color: "#210702" }}>{blocks.brand.title}</h4>
              {/* 11/12 (LEO) — tablette (768-1023 px) : carte trop étroite pour 2 colonnes, « Remboursements » chevauchait
                  « Supprimer mon compte » (relevé pendant la passe premium chill) → 1 colonne entre md et lg. */}
              <ul className="mt-3 grid grid-cols-2 gap-x-3 md:grid-cols-1 lg:grid-cols-2">
                {blocks.brand.links.map((l) => <li key={l.href}><Link href={l.href} className="flex min-h-[40px] items-center text-sm font-semibold text-ink hover:text-owner-dark">{l.label}</Link></li>)}
              </ul>
            </div>
          </div>
        )}
        {/* 31/10 (GUS, Daniel) — « Nos villes » (4 pages piliers, section quartiers) + « Blog », toutes langues,
            depuis une seule liste (lib/footerCities3110.ts). Empilé à 375 px, 2 colonnes dès 768 px. */}
        {(() => { const ft = FOOTER_CITY_TXT[lang] ?? FOOTER_CITY_TXT.en; return (
        <div className="mb-10 grid grid-cols-1 gap-6 md:grid-cols-2" data-footer-villes-3110={lang}>
          <div className="rounded-[26px] bg-white p-5 md:p-6">
            <h4 className="text-[16px] font-bold tracking-[-0.01em]" style={{ color: "#A82E06" }}>{ft.cities}</h4>
            <ul className="mt-3 grid grid-cols-2 gap-x-3">
              {FOOTER_CITIES.map((c) => <li key={c.href}><Link href={c.href} className="flex min-h-[44px] items-center text-sm font-semibold text-ink hover:text-owner-dark">{footerCityName(c, lang)}</Link></li>)}
            </ul>
            <Link href="/villes" className="mt-1 flex min-h-[44px] items-center text-sm font-bold text-owner-dark underline-offset-2 hover:underline">{ft.all} →</Link>
          </div>
          <div className="rounded-[26px] bg-white p-5 md:p-6">
            <h4 className="text-[16px] font-bold tracking-[-0.01em]" style={{ color: "#1B50CC" }}>{ft.blog}</h4>
            <ul className="mt-3 space-y-0">
              {FOOTER_POSTS.map((p) => <li key={p.href}><Link href={p.href} className="flex min-h-[44px] items-center break-words text-sm font-semibold text-ink hover:text-sitter-dark">{p.label}</Link></li>)}
            </ul>
            <Link href="/blog" className="mt-1 flex min-h-[44px] items-center text-sm font-bold underline-offset-2 hover:underline" style={{ color: "#1B50CC" }}>{ft.allPosts} →</Link>
          </div>
        </div>); })()}
        <div className="grid grid-cols-2 gap-8 md:grid-cols-6">
          <div className="col-span-2">
            <LogoWithText />
            <p className="mt-3 max-w-sm text-sm text-ink-muted">
              {t("footer_company")}
            </p>
            <p className="mt-2 text-sm text-ink-muted">
              <a href="mailto:contact@hopetsit.com" className="hover:text-ink max-lg:inline-flex max-lg:min-h-[44px] max-lg:items-center">
                contact@hopetsit.com
              </a>
            </p>
            {/* v23.1.452 — Daniel : CTA PawMap (fonctionnalité phare) dans le
                footer, présent sur chaque page. */}
            <div className="mt-5">
              <PawMapCTA size="compact" />
            </div>
            {/* v402 — réseaux sociaux HoPetSit (Daniel). */}
            <div className="mt-4 flex items-center gap-3">
              {SOCIALS.map((s) => (
                <a
                  key={s.label}
                  href={s.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={s.label}
                  title={s.label}
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-ink-muted transition hover:text-ink hover:shadow max-lg:h-11 max-lg:w-11"
                >
                  {s.icon}
                </a>
              ))}
            </div>
          </div>
          {(blocks ? cols.filter((c) => c.title === "Guides").map((c) => ({ ...c, title: blocks.seo })) : cols).map((c) => (
            <div key={c.title} className={blocks ? "col-span-2 md:col-span-4" : undefined}>
              <h4 className="text-[15px] font-bold text-ink">
                {c.title}
              </h4>
              {/* v583 — pouce (Bob, 22/09) : ces liens faisaient 17 px de haut
                  pour 8 px d'ecart. On visait « Conditions generales » et on
                  ouvrait « Confidentialite ». Sur telephone chaque lien occupe
                  44 px et l'ecart tombe a 0 : la zone grandit, le pied de page
                  ne s'allonge presque pas. Le bureau est inchange. */}
              <ul className={blocks ? "mt-3 grid grid-cols-1 gap-x-6 sm:grid-cols-2" : "mt-3 space-y-2 max-lg:space-y-0"}>
                {c.links.map((l) => (
                  <li key={l.href}>
                    <Link
                      href={l.href}
                      className="text-sm text-ink-muted hover:text-ink max-lg:flex max-lg:min-h-[44px] max-lg:items-center"
                    >
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="mt-10 border-t border-[#FFC9A8] pt-6 text-[13px] text-ink-muted">
          © {year} CARDELLI HERMANOS LIMITED · {t("footer_rights")}
        </div>
      </div>
    </footer>
  );
}
