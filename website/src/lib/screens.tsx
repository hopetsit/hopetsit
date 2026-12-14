// v534 — captures d'écran de l'app, par langue (jeu FR / jeu EN, autres
// langues → EN).
// v562 — captures RÉELLES sans texte incrusté : ce sont les pages du site qui
// les encadrent (PhoneFrame). JPEG 1080 px, qualité 82.
// v580 (22/09/2026) — jeu REFAIT sur simulateur iPhone 17 Pro, position Paris,
// avec l'app à jour : nouveau design, fond à pattes, zéro gris, accents
// français corrigés. Les anciennes (v561, 13/09) montraient l'app d'avant les
// refontes 571→580 ; v573 ne couvrait que la carte.
// v589 (26/09/2026) — 01-carte / 01-map REFAITES sur iPhone 17e (build 588) :
// nouvelle PawMap (languette Options, pilule Direct, capsule droite, membres
// avec photo), Paris, 9:41, mêmes noms et dimensions (1080×2348, q82).

export type ScreenShot = { src: string; alt: string; w?: number; h?: number };
// 14/12/2026 (666, BOB) — jeu refait avec la nouvelle identité (chiot, menu
// flottant, couleurs officielles) : comptes d'essai, aucun vrai membre, 9:41.
const W666 = 768;
const H666 = 1670;

const EN: ScreenShot[] = [
  { src: "/screens/v666/en/01-pawmap.webp", alt: "PawMap", w: W666, h: H666 },
  { src: "/screens/v666/en/02-accueil.webp", alt: "Owner home", w: W666, h: H666 },
  { src: "/screens/v666/en/03-reservations.webp", alt: "Confirmed bookings", w: W666, h: H666 },
  { src: "/screens/v666/en/04-promeneur.webp", alt: "Dog walker home", w: W666, h: H666 },
  { src: "/screens/v666/en/05-boutique.webp", alt: "Shop", w: W666, h: H666 },
];

const FR: ScreenShot[] = [
  { src: "/screens/v666/fr/01-pawmap.webp", alt: "PawMap", w: W666, h: H666 },
  { src: "/screens/v666/fr/02-accueil.webp", alt: "Accueil propriétaire", w: W666, h: H666 },
  { src: "/screens/v666/fr/03-reservations.webp", alt: "Rendez-vous confirmés", w: W666, h: H666 },
  { src: "/screens/v666/fr/04-promeneur.webp", alt: "Accueil promeneur", w: W666, h: H666 },
  { src: "/screens/v666/fr/05-boutique.webp", alt: "Boutique", w: W666, h: H666 },
];

/** Jeu complet (5 visuels, une seule carte) pour la langue courante. */
export function screensFor(lang: string): ScreenShot[] {
  return lang === "fr" ? FR : EN;
}

/** Les 4 premiers, pour la bande de la page /download. */
export function screensPreviewFor(lang: string): ScreenShot[] {
  return screensFor(lang).slice(0, 4);
}

/** Capture PawMap mise en avant (Paris en FR, Dallas sinon). */
export function pawmapShotFor(lang: string): string {
  return lang === "fr" ? "/screens/v666/fr/01-pawmap.webp" : "/screens/v666/en/01-pawmap.webp";
}

/** Cadre de téléphone sobre (bord sombre, coins très arrondis, ombre douce). */
export function PhoneFrame({
  src,
  alt,
  className = "",
  priority = false,
  w = 1080,
  h = 2340,
}: {
  src: string;
  alt: string;
  className?: string;
  priority?: boolean;
  /** Dimensions réelles du fichier (réserve la place : aucun saut de mise en page). */
  w?: number;
  h?: number;
}) {
  // 28/11/2026 (BOB, ordre de Daniel) — fond crème pendant le chargement : sur une connexion lente, l'écran du
  // téléphone restait NOIR une à deux secondes (fond `bg-black` sous une image chargée à la demande).
  return (
    <div className={`rounded-[36px] bg-[#210702] p-[6px] shadow-[0_30px_60px_-28px_rgba(33,7,2,0.45)] ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt={alt}
        width={w}
        height={h}
        loading={priority ? "eager" : "lazy"}
        decoding="async"
        {...(priority ? { fetchPriority: "high" as const } : {})}
        className="block h-auto w-full rounded-[30px] bg-[#FFF0E5]"
      />
    </div>
  );
}
