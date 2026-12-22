// 27/09/2026 — LEO : ancien src/app/layout.tsx, devenu le squelette commun
// des layouts racines de chaque groupe de routes (src/app/(site), (fr), (en),
// (de)…). Pourquoi plusieurs layouts racines : c'est le seul moyen, sans
// rendre les pages dynamiques, de servir <html lang> et le texte de l'en-tête
// et du pied de page dans la langue de la page (décision de Daniel du 27/09 :
// français par défaut, mais les pages USA restent en anglais, les pages
// allemandes en allemand, etc.).
import type { ReactNode } from "react";
import type { Metadata, Viewport } from "next";
import { Nunito, Poppins } from "next/font/google";
import "@/app/globals.css";
import type { Lang } from "@/lib/i18n/langs";
import { LanguageProvider } from "@/lib/i18n/LanguageProvider";
import { dictFor } from "@/lib/i18n/serverDicts";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { DownloadAppBanner } from "@/components/DownloadAppBanner";
// 29/09 (NEO, mission BOB) — rappel du brouillon de demande laissé sans finir.
import DraftReminder2909 from "@/components/DraftReminder2909";
import { AppLinkOpener } from "@/components/AppLinkOpener";
import SiteAnalytics from "@/components/SiteAnalytics";
// 06/11 (SAM, ordre de Daniel) — pixel Meta après consentement (bandeau fr/en, choix mémorisé).
import MetaPixel from "@/components/MetaPixel";
import { RoleWallpaper } from "@/components/RoleWallpaper";
// 664 (13/12) — bannière HoPetSit en direct (patte, titre, une ligne) + son choisi, pour une personne connectée.
import LiveBannerGate664 from "@/components/LiveBannerGate664";
import { MemberNav667 } from "@/components/MemberNav667";
import "@/styles/hub664.css";
// 17/11 (LEO) — variante du fond du site (A sobre / B animal) : une seule constante, lue ici.
import { SITE_BG_1711 } from "@/lib/siteBg1711";
// 11/12 (LEO) — fond « premium chill » du site (feu vert de Daniel) : feuille importée après globals.css,
// toutes ses règles sous html[data-chill]. Attribut posé par défaut ; NEXT_PUBLIC_SITE_CHILL=0 le retire
// (coupe-circuit : ancien rendu). Étalé : aucune clé dans le HTML quand il est coupé.
import "@/styles/chill1112.css";
// 11/12 (LEO) — ZÉRO GRIS (ordre de Daniel) : jetons teintés du profil, valables chill allumé OU coupé.
import "@/styles/zerogris1112.css";
// 14/12/2026 — identité officielle (logo et couleurs de Daniel) : importée en dernier, elle l'emporte.
import "@/styles/identite1412.css";
// 17/12/2026 — nouveau design de l'app (cartes sans filet, boutons à plat, Rex) : importée en dernier, elle l'emporte.
import "@/styles/design667.css";
// 18/12/2026 — mode sombre (bouton lune / soleil de l'en-tête) : couleurs calculées à la construction + ces réglages.
import "@/styles/dark1812.css";
import { THEME_SCRIPT_1812 } from "@/lib/theme1812";
import { DarkInline1812 } from "@/components/ThemeToggle1812";
import { SITE_CHILL_1112 } from "@/lib/siteChill1112";

// 17/12/2026 — texte en Nunito (pack de Daniel : « Poppins pour les titres, Nunito pour le texte »), police variable : un seul fichier.
// 667 (vitesse) — seul le sous-ensemble « latin » est préchargé ; « latin-ext » (polonais, ő, ș…) reste déclaré et se charge
// tout seul dès qu'une page en a besoin : −59 Ko à chaque première visite.
const nunito = Nunito({ subsets: ["latin"], display: "swap" });
// Poppins Bold : titres et boutons (charte officielle du 14/12).
const poppins = Poppins({ subsets: ["latin"], weight: ["600", "700", "800"], display: "swap", variable: "--font-poppins" });

export const rootMetadata: Metadata = {
  // 22/12/2026 (BOB, demande de Daniel sur l'affichage Google) : le site vit sur www.hopetsit.com (l'adresse sans www
  // redirige en 308). Les balises et les données structurées donnaient l'adresse SANS www : Google affichait
  // « hopetsit.com » comme nom du site au lieu de « HoPetSit ». Tout pointe maintenant sur l'adresse réelle.
  metadataBase: new URL("https://www.hopetsit.com"),
  // v561 — bandeau Safari « Ouvrir dans l'app » (Smart App Banner) : quand un
  // lien de mail atterrit malgré tout sur le site depuis un iPhone, l'app est
  // proposée en un tap.
  other: { "apple-itunes-app": "app-id=6763645719" },
  title: {
    default: "HoPetSit — Pet sitters and dog walkers worldwide",
    template: "%s · HoPetSit",
  },
  description:
    "Book trusted pet sitters and dog walkers in 177 countries worldwide — USA included — or earn money taking care of pets you love. One app, three roles, full transparency.",
  applicationName: "HoPetSit",
  authors: [{ name: "CARDELLI HERMANOS LIMITED" }],
  keywords: [
    "pet sitter", "dog walker", "pet sitting USA", "pet sitting worldwide", "dog boarding",
    "pet care marketplace", "HoPetSit", "garde animaux", "promeneur de chien",
  ],
  openGraph: {
    type: "website",
    siteName: "HoPetSit",
    url: "https://www.hopetsit.com",
    title: "HoPetSit — Pet sitters and dog walkers worldwide",
    description:
      "Trusted marketplace connecting pet owners with sitters and dog walkers in 177 countries worldwide.",
    // v532 — vignette de partage RASTER. Avant : "/logo.svg" — or WhatsApp,
    // Instagram, Facebook et X ne rendent PAS les SVG en og:image : tous les
    // liens partagés depuis l'app sortaient sans aperçu. 1200x630 = format
    // attendu par summary_large_image.
    images: [
      {
        // 22/12/2026 — image en haute définition (2400 x 1260), avec l'App Store et Google Play : l'app en avant.
        url: "/og-image-hd.png",
        width: 2400,
        height: 1260,
        alt: "HoPetSit — pet sitting & dog walking app, on the App Store and Google Play",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "HoPetSit",
    description:
      "Pet sitters and dog walkers worldwide. One app, three roles, full transparency.",
    images: ["/og-image-hd.png"],
  },
  // v577 — SEO (21/09/2026) : la VIGNETTE Google. Sans `max-image-preview:large`
  // Google se limite par défaut a une miniature minuscule, voire a rien du tout,
  // a cote du resultat de recherche — c'est le reglage le plus rentable
  // disponible et il est gratuit. `max-snippet:-1` laisse Google afficher un
  // extrait de texte complet. Les espaces prives ne sont pas concernes : ils
  // recoivent `X-Robots-Tag: noindex` via src/middleware.ts, et en cas de
  // conflit Google applique toujours la directive la plus restrictive.
  // Ne PAS retirer `index`/`follow` : cette balise est heritee par toutes les
  // pages vitrine, qui doivent rester indexables.
  robots: {
    index: true,
    follow: true,
    "max-image-preview": "large",
    "max-snippet": -1,
    "max-video-preview": -1,
  },
  // v402 — Daniel : "sur Google le favicon sort Wix". Google ignore souvent
  // les favicons SVG et préfère un favicon.ico raster. On sert donc d'abord le
  // .ico + des PNG (logo HoPetSit) ; le SVG reste pour les navigateurs modernes.
  // v532 — logo HOPE26. L'entrée favicon.svg est retirée : le nouveau logo est
  // un rendu raster (dégradés + halo), il n'existe pas en SVG fidèle, et les
  // navigateurs qui préfèrent le SVG afficheraient encore l'ANCIEN logo.
  // 14/12/2026 — nouveau favicon (pack de Daniel : le chiot au clin d'œil en
  // repère de carte), sur toutes les pages et dans toutes les langues. Le SVG
  // est de nouveau fidèle : il revient, net à toutes les tailles ; le .ico
  // annonce ses tailles réelles (avec « any », Chrome le préférait au SVG) et
  // le 48 px est la taille que Google demande pour ses résultats.
  // « ?v=1412b » : les navigateurs gardent un favicon très longtemps ; changer
  // ce numéro à chaque nouveau dessin. L'admin garde le sien.
  icons: {
    icon: [
      { url: "/favicon.ico?v=1412b", sizes: "16x16 32x32 48x48" },
      { url: "/favicon.svg?v=1412b", type: "image/svg+xml", sizes: "any" },
      { url: "/icon-48.png?v=1412b", type: "image/png", sizes: "48x48" },
      { url: "/icon-32.png?v=1412b", type: "image/png", sizes: "32x32" },
      { url: "/icon-16.png?v=1412b", type: "image/png", sizes: "16x16" },
      { url: "/icon-192.png?v=1412b", type: "image/png", sizes: "192x192" },
      { url: "/icon-512.png?v=1412b", type: "image/png", sizes: "512x512" },
    ],
    apple: "/apple-touch-icon.png?v=1412b",
    shortcut: "/favicon.ico?v=1412b",
  },
};

export const rootViewport: Viewport = {
  themeColor: "#F5551A",
  width: "device-width",
  initialScale: 1,
};

export function RootShell({
  lang,
  locked = false,
  children,
}: {
  /** Langue du HTML servi (et de l'en-tête / pied de page au premier affichage). */
  lang: Lang;
  /** Page écrite dans cette langue : <html lang> ne suit pas le choix du visiteur. */
  locked?: boolean;
  children: ReactNode;
}) {
  return (
    <html suppressHydrationWarning lang={lang} data-lang-lock={locked ? "1" : undefined} data-bg={SITE_BG_1711 === "old" ? undefined : SITE_BG_1711} className={`${nunito.className} ${poppins.variable}`} {...(SITE_CHILL_1112 ? { "data-chill": "1" } : {})}>
      <body className="min-h-screen bg-white text-ink antialiased">
        {/* 18/12 — avant tout affichage : pas d'éclair blanc pour qui a choisi le sombre. */}
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT_1812 }} />
        {/* v23.1.267 — SEO/AEO : données structurées Organization + WebSite. */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@graph": [
                {
                  "@type": "Organization",
                  "@id": "https://www.hopetsit.com/#organization",
                  name: "HoPetSit",
                  // v534 — Google corrige « hopetsit » vers un concurrent :
                  // variantes du nom pour renforcer l'entité de marque.
                  alternateName: ["Ho Pet Sit", "HoPetSit App", "hopetsit.com"],
                  legalName: "CARDELLI HERMANOS LIMITED",
                  url: "https://www.hopetsit.com",
                  logo: "https://www.hopetsit.com/icon-512.png",
                  email: "hopetsit@gmail.com",
                  description:
                    "Trusted marketplace connecting pet owners with sitters and dog walkers worldwide.",
                  // v402 — référencement des réseaux sociaux officiels (Google
                  // les associe à la marque via sameAs).
                  sameAs: [
                    "https://www.instagram.com/hopetsit/",
                    "https://www.tiktok.com/@hopetsit",
                    "https://www.youtube.com/@HoPetSit/shorts",
                    "https://www.facebook.com/people/Hopetsit/61590596619482/",
                  ],
                },
                {
                  "@type": "WebSite",
                  "@id": "https://www.hopetsit.com/#website",
                  url: "https://www.hopetsit.com",
                  name: "HoPetSit",
                  // 22/12/2026 — nom du site dans Google : « HoPetSit », avec des variantes de secours.
                  alternateName: ["HoPetSit App", "hopetsit.com"],
                  publisher: { "@id": "https://www.hopetsit.com/#organization" },
                  inLanguage: ["en", "fr", "es", "de", "it", "pt"],
                },
                // v516 — SEO : l'app Android est LIVE sur Google Play →
                // données structurées MobileApplication pour que Google
                // associe le site et l'app (fiche enrichie + lien
                // d'installation dans les résultats de recherche).
                {
                  "@type": "MobileApplication",
                  "@id": "https://www.hopetsit.com/#app",
                  name: "HoPetSit",
                  // v518 — approuvée par Apple : dispo Android ET iOS.
                  operatingSystem: "ANDROID, IOS",
                  applicationCategory: "LifestyleApplication",
                  installUrl:
                    "https://play.google.com/store/apps/details?id=com.cardellihermanos.hopetsit",
                  sameAs: [
                    "https://play.google.com/store/apps/details?id=com.cardellihermanos.hopetsit",
                    "https://apps.apple.com/app/hopetsit/id6763645719",
                  ],
                  url: "https://www.hopetsit.com/download",
                  offers: { "@type": "Offer", price: "0", priceCurrency: "EUR" },
                  publisher: { "@id": "https://www.hopetsit.com/#organization" },
                  inLanguage: ["en", "fr", "es", "de", "it", "pt"],
                },
              ],
            }),
          }}
        />
        {/* Textes de la langue de la page seulement (dans le HTML servi). */}
        <LanguageProvider base={lang} baseDict={dictFor(lang)} locked={locked}>
          <Header />
          {/* v23.1.452 — bannière de téléchargement site-wide (desktop : barre
              fine en flux sous le Header ; mobile : bouton flottant). */}
          <DownloadAppBanner />
          {/* 29/09 (NEO) — « Ta demande n'est pas partie » : bandeau si un brouillon
              de /posts/create dort dans ce navigateur (jamais sur le formulaire lui-même). */}
          <DraftReminder2909 />
          {/* v561 — arrivée depuis un mail/push sur mobile : on tente d'ouvrir
              l'app sur le même chemin (hopetsit://…) avant de laisser la page
              web s'afficher. */}
          <AppLinkOpener />
          {/* v576 — mesure d'audience maison : pages vues + clics vers les
              stores. Sans cookie, sans stockage local, sans donnée
              personnelle → aucun bandeau de consentement requis. */}
          <SiteAnalytics />
          {/* 06/11 (SAM) — pixel Meta : RIEN ne se charge avant « Accepter » (bandeau ConsentBanner) ;
              « Refuser » = rien, la mesure maison ci-dessus continue. */}
          <MetaPixel />
          {/* 25/09 — LOT D : fond « à mon animal » (rôle + espèce → globals.css). */}
          <RoleWallpaper />
          <DarkInline1812 />
          <LiveBannerGate664 />
          <main>{children}</main>
          <Footer />
          {/* 17/12 — menu de l'app (5 destinations) au téléphone, pour une personne connectée, dans son espace. */}
          <MemberNav667 />
        </LanguageProvider>
      </body>
    </html>
  );
}
