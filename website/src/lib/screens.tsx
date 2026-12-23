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
// 15/12/2026 (667, BOB, ordre de Daniel) — jeu refait avec l'app de la 667 : photos de profil, PawMap vivante, et la
// capture dans la LANGUE du visiteur (6 jeux ; polonais, coréen et japonais voient l'anglais). Données de démonstration :
// aucun vrai membre, aucune note inventée, photos libres de droits. Source : ~/hopetsit-social/preuves/captures_667.
// 23/12/2026 (675, PAM pour BOB, demande de Daniel) — mêmes 4 écrans, mêmes 6 langues, refaits avec l'app de la 675
// (accueil « À faire », candidats « Choisir », conversation avec « Réserver directement », nouvelle PawMap). Mêmes noms,
// même format (WebP 768 × 1669) : seul le dossier change. Le jeu v667 reste en place. Source : ~/hopetsit-social/preuves/captures_675.
const DIR_SCREENS = "/screens/v675";
const W667 = 768;
const H667 = 1669;
const SETS_667 = ["fr", "en", "es", "de", "it", "pt"] as const;
type Set667 = (typeof SETS_667)[number];
const FILES_667 = ["01-accueil", "02-candidats", "04-pawmap", "03-conversation"] as const;
const ALT_667: Record<Set667, [string, string, string, string]> = {
  fr: ["Accueil : trois candidats ont répondu", "Comparer les candidats et leurs prix", "PawMap : gardiens, promeneurs et lieux du quartier", "Écrire au gardien avant de choisir"],
  en: ["Home: three candidates have replied", "Compare candidates and their prices", "PawMap: sitters, walkers and places nearby", "Message the sitter before you choose"],
  es: ["Inicio: tres candidatos han respondido", "Compara los candidatos y sus precios", "PawMap: cuidadores, paseadores y lugares del barrio", "Escribe al cuidador antes de elegir"],
  de: ["Start: drei Bewerber haben geantwortet", "Bewerber und Preise vergleichen", "PawMap: Tiersitter, Gassigeher und Orte in der Nähe", "Dem Tiersitter schreiben, bevor du wählst"],
  it: ["Home: tre candidati hanno risposto", "Confronta i candidati e i loro prezzi", "PawMap: pet sitter, dog walker e luoghi del quartiere", "Scrivi al pet sitter prima di scegliere"],
  pt: ["Início: três candidatos responderam", "Compara os candidatos e os preços", "PawMap: pet sitters, passeadores e locais do bairro", "Escreve ao pet sitter antes de escolher"],
};
const set667 = (lang: string): Set667 => ((SETS_667 as readonly string[]).includes(lang) ? (lang as Set667) : "en");

/** Les 4 captures de la langue ; l'accueil du site montre les 3 premières, /download les 4. */
export function screensPreviewFor(lang: string): ScreenShot[] {
  const l = set667(lang);
  return FILES_667.map((f, i) => ({ src: `${DIR_SCREENS}/${l}/${f}.webp`, alt: ALT_667[l][i], w: W667, h: H667 }));
}

/** Capture PawMap mise en avant (Paris, ou le Texas en anglais). */
export function pawmapShotFor(lang: string): string {
  return `${DIR_SCREENS}/${set667(lang)}/04-pawmap.webp`;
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
