// 11/12/2026 (LEO) — consigne de Daniel : « pas de fond blanc, garde les mêmes motifs, premium chill » (app ET site),
// VALIDÉE pour tout le site (feu vert du 11/12). Le style : src/styles/chill1112.css (jumeau de
// frontend/lib/widgets/ui661.dart), importé par RootShell ; toutes ses règles sont sous html[data-chill].
// ALLUMÉ PAR DÉFAUT. Coupe-circuits, pour revenir à l'ancien rendu sans toucher au code :
//   · NEXT_PUBLIC_SITE_CHILL=0 au build (Vercel) → RootShell ne pose plus data-chill : tout le site revient au rendu d'avant ;
//   · ?chill=0 dans l'adresse → ce navigateur seulement, retenu pour l'onglet (?chill=1 pour le rallumer) — RoleWallpaper.
export const SITE_CHILL_1112: boolean = process.env.NEXT_PUBLIC_SITE_CHILL !== "0";
export const CHILL_SESSION_KEY_1112 = "hps_chill_1112";
