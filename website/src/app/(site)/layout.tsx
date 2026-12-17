// 27/09/2026 — LEO : layout racine des pages GÉNÉRIQUES (accueil, carte,
// connexion, tableau de bord, tarifs…). Décision de Daniel : servies en
// FRANÇAIS ; un visiteur dont le navigateur est dans une autre langue du site
// la retrouve dès le chargement (voir LanguageProvider). Squelette commun :
// components/RootShell.tsx.
import type { Metadata } from "next";
import { RootShell, rootMetadata, rootViewport } from "@/components/RootShell";
import { t as bundles } from "@/lib/i18n/translations";

// 17/12/2026 (GUS) — Search Console 28 j, France, page d'accueil : hors la marque, les recherches
// sont « site pour garder des animaux » (11e place), « site de pet sitter / pet sitting »,
// « meilleur site petsitter », « plateforme garde animaux » (5e-11e), 0 clic. L'ancien titre
// (« Réserver un pet-sitter ou un promeneur en ligne ») ne disait ni « site » ni « garder ».
// Seuls le titre et la description servis à Google changent ; le texte de la page est inchangé.
// Même texte que le titre posé côté client par <PageTitle> (translations.ts, fr).
const fr = bundles.fr;
const TITLE = fr.page_title_home;
const DESCRIPTION = fr.page_desc_home;

export const metadata: Metadata = {
  ...rootMetadata,
  title: { default: TITLE, template: "%s · HoPetSit" },
  description: DESCRIPTION,
  openGraph: { ...rootMetadata.openGraph, title: TITLE, description: DESCRIPTION, locale: "fr_FR" },
  twitter: { ...rootMetadata.twitter, description: DESCRIPTION },
};
export const viewport = rootViewport;

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <RootShell lang="fr">
      {children}
    </RootShell>
  );
}
