// 18/12/2026 (PawMap du site au niveau de l'app 667) — COULEURS DU FOND DE CARTE + CARTE DE NUIT.
//
// L'app colore Google Maps avec un style JSON (frontend/lib/views/map/pawmap_style667.dart). Le site, lui, n'a
// JAMAIS utilisé Google Maps : il affiche des tuiles OpenStreetMap avec Leaflet, sans clé. On garde ce moteur tel
// quel (aucune clé, aucun appel nouveau) et on recolore les tuiles par un filtre SVG posé sur chaque tuile :
//   1. la luminance de chaque pixel passe par une « carte de dégradé » (crème de l'app le jour, brun la nuit) :
//      fond #f5e9da, îlots #f1e2d0, rues #fffcf2, textes #7a5a43 ; nuit : fond #38241f, rues #5c4036, textes #e0c1ad ;
//   2. la teinte d'origine est rajoutée (parcs verts, eau bleue) par une courbe : bleu de l'eau renforcé, jaune et
//      rouge des grands axes atténués (les routes restent crème le jour, brunes la nuit).
// Les valeurs sont calculées pour que les couleurs OpenStreetMap tombent sur celles de l'app (contrôle :
// scripts/test-pawmap667-site.mjs). Le satellite n'est jamais recoloré (comme l'app).
//
// Carte de nuit : l'app suit SON thème (clair / sombre). Le site n'a pas de thème sombre : « Automatique » suit
// l'HEURE LOCALE (nuit de 20 h à 7 h). « Jour » et « Nuit » forcent. Même choix à trois cases que l'app.

export type Night667 = "auto" | "day" | "night";

/** Clé du choix sur cet appareil. L'ancien drapeau `hopetsit:mapDark` (« 1 » = nuit) est relu une fois. */
export const NIGHT_KEY_667 = "hopetsit:mapNight667";
export const NIGHT_LEGACY_KEY = "hopetsit:mapDark";

/** Heures de nuit de « Automatique » : de 20 h (inclus) à 7 h (exclu). */
export const NIGHT_FROM_667 = 20;
export const NIGHT_TO_667 = 7;

export function parseNight667(v: unknown): Night667 | null {
  return v === "auto" || v === "day" || v === "night" ? v : null;
}

/** Choix à appliquer. Pur. Même reprise que l'app : qui avait choisi « nuit » garde « Nuit », les autres passent en « Automatique ». */
export function pickNight667(saved: unknown, legacy: unknown): Night667 {
  return parseNight667(saved) ?? (legacy === "1" ? "night" : "auto");
}

/** La carte est-elle de nuit ? Pur. */
export function nightOn667(choice: Night667, now: Date = new Date()): boolean {
  if (choice === "night") return true;
  if (choice === "day") return false;
  const h = now.getHours();
  return h >= NIGHT_FROM_667 || h < NIGHT_TO_667;
}

export function readNight667(): Night667 {
  try { return pickNight667(localStorage.getItem(NIGHT_KEY_667), localStorage.getItem(NIGHT_LEGACY_KEY)); } catch { return "auto"; }
}

export function saveNight667(c: Night667): void {
  try {
    localStorage.setItem(NIGHT_KEY_667, c);
    // L'ancien drapeau reste juste pour les pages qui le lisent encore : « 1 » seulement si la nuit est forcée.
    localStorage.setItem(NIGHT_LEGACY_KEY, c === "night" ? "1" : "0");
  } catch { /* stockage refusé : le choix vaut pour la visite */ }
}

/** Classe à poser sur la couche de tuiles OpenStreetMap. */
export function tileClass667(night: boolean): string {
  return night ? "hps-tiles667 hps-tiles667-night" : "hps-tiles667 hps-tiles667-day";
}

// Tables de la carte de dégradé (21 points, luminance 0 → 1) et matrice qui rajoute la teinte (k × (couleur − luminance) + 0,5).
export const TILE_FILTERS_667 = {
  day: {
    r: "0.3529 0.4 0.4471 0.4883 0.518 0.5476 0.5773 0.6069 0.6365 0.6662 0.6958 0.7255 0.7621 0.7987 0.8353 0.8719 0.9085 0.9355 0.9512 0.9683 1.0",
    g: "0.2431 0.2843 0.3255 0.3625 0.3912 0.4199 0.4486 0.4773 0.506 0.5347 0.5635 0.5922 0.6388 0.6854 0.7321 0.7787 0.8254 0.8671 0.897 0.928 0.9882",
    b: "0.1725 0.2064 0.2402 0.2717 0.2985 0.3253 0.3522 0.379 0.4058 0.4326 0.4595 0.4863 0.5372 0.5882 0.6391 0.6901 0.741 0.7907 0.8309 0.8729 0.949",
    hue: "1.12 -0.944 -0.176 0 0.5 -0.48 0.656 -0.176 0 0.5 -0.48 -0.944 1.424 0 0.5 0 0 0 1 0",
    // courbe de la teinte : bleu de l'eau renforcé, jaune et rouge des grands axes atténués (routes crème comme l'app)
    hr: "0.0 0.0 0.1 0.3 0.5 0.5625 0.625 0.6875 0.75",
    hg: "0.0 0.125 0.25 0.375 0.5 0.625 0.75 0.875 1.0",
    hb: "0.35 0.3875 0.425 0.4625 0.5 0.7 0.9 1.0 1.0",
  },
  night: {
    r: "0.9529 0.925 0.8971 0.8675 0.8345 0.8016 0.7686 0.7357 0.7027 0.6698 0.6369 0.6039 0.5255 0.4471 0.3686 0.2902 0.2099 0.1806 0.2004 0.2422 0.3608",
    g: "0.8431 0.8108 0.7784 0.7453 0.7104 0.6756 0.6408 0.606 0.5711 0.5363 0.5015 0.4667 0.399 0.3314 0.2637 0.1961 0.1318 0.108 0.1244 0.1575 0.251",
    b: "0.7686 0.7348 0.701 0.667 0.6326 0.5983 0.5639 0.5296 0.4952 0.4609 0.4265 0.3922 0.3353 0.2784 0.2216 0.1647 0.1085 0.0884 0.1048 0.1341 0.2118",
    hue: "0.91 -0.767 -0.143 0 0.5 -0.39 0.533 -0.143 0 0.5 -0.39 -0.767 1.157 0 0.5 0 0 0 1 0",
    // nuit : rouge des grands axes atténué (bruns), vert des parcs et bleu de l'eau renforcés
    hr: "0.0 0.05 0.2 0.35 0.5 0.5312 0.5625 0.5938 0.625",
    hg: "0.05 0.1625 0.275 0.3875 0.5 0.6625 0.825 0.9875 1.0",
    hb: "0.35 0.3875 0.425 0.4625 0.5 0.7375 0.975 1.0 1.0",
  },
} as const;

const LUM = "0.3 0.59 0.11 0 0 0.3 0.59 0.11 0 0 0.3 0.59 0.11 0 0 0 0 0 1 0";
/** Gris moyen (0,5) à l'opacité de la tuile : retire le « + 0,5 » de la teinte sans constante. */
const HALF = "0 0 0 0 0.5 0 0 0 0 0.5 0 0 0 0 0.5 0 0 0 1 0";

function filterSvg(id: string, f: { r: string; g: string; b: string; hue: string; hr: string; hg: string; hb: string }): string {
  return `<filter id="${id}" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB">`
    + `<feColorMatrix in="SourceGraphic" type="matrix" values="${LUM}" result="l"/>`
    + `<feComponentTransfer in="l" result="g"><feFuncR type="table" tableValues="${f.r}"/><feFuncG type="table" tableValues="${f.g}"/><feFuncB type="table" tableValues="${f.b}"/></feComponentTransfer>`
    + `<feColorMatrix in="SourceGraphic" type="matrix" values="${f.hue}" result="c0"/>`
    + `<feComponentTransfer in="c0" result="c"><feFuncR type="table" tableValues="${f.hr}"/><feFuncG type="table" tableValues="${f.hg}"/><feFuncB type="table" tableValues="${f.hb}"/></feComponentTransfer>`
    // Somme finale g + c − 0,5 SANS constante (k4). Une constante n'est pas multipliée par l'opacité : le bord d'une tuile,
    // à moitié opaque dès que l'écran n'est pas à un nombre entier de pixels (beaucoup d'Android, Windows à 125 %, zoom du
    // navigateur), sortait presque noir → quadrillage sombre entre les tuiles, de jour comme de nuit (vu le 18/12).
    // On passe par la moyenne (0,5 g + 0,5 c), puis 2 × moyenne − « demi » (0,5 à l'opacité de la tuile) : même couleur, bord propre.
    + `<feColorMatrix in="SourceGraphic" type="matrix" values="${HALF}" result="h"/>`
    + `<feComposite in="g" in2="c" operator="arithmetic" k1="0" k2="0.5" k3="0.5" k4="0" result="s"/>`
    + `<feComposite in="s" in2="h" operator="arithmetic" k1="0" k2="2" k3="-1" k4="0"/>`
    + `</filter>`;
}

/**
 * Feuille de style des tuiles recolorées. Le filtre est posé sur CHAQUE TUILE (`img.leaflet-tile`), jamais sur la couche
 * ni sur les épingles. Pourquoi : la couche Leaflet mesure 0 × 0 (ses tuiles sont en position absolue) et Safari / iPhone
 * n'applique PAS un filtre `url(#…)` à un élément de taille nulle — la carte y restait grise (OpenStreetMap brut).
 * Vu le 18/12 dans Safari du simulateur iPhone : posé par tuile, le jour sort crème et la nuit brune, comme dans Chrome.
 */
/** Fond de la carte sous les tuiles : la couleur du sol recoloré. Le moindre jour entre deux tuiles (écran à pixels non entiers) s'y fond. */
export const TILE_GROUND_667 = { day: "#f1e3d2", night: "#33211c" } as const;
export const TILES_CSS_667 = `.hps-tiles667-day img.leaflet-tile{filter:url(#hps667-day)}.hps-tiles667-night img.leaflet-tile{filter:url(#hps667-night)}`
  + `html .leaflet-container:has(.hps-tiles667-day){background-color:${TILE_GROUND_667.day}}html .leaflet-container:has(.hps-tiles667-night){background-color:${TILE_GROUND_667.night}}`;

/** Pose une seule fois, dans <body>, les deux filtres SVG et leur feuille. Sans effet hors navigateur. */
export function ensureTileFilters667(): void {
  if (typeof document === "undefined" || document.getElementById("hps667-tile-filters")) return;
  const box = document.createElement("div");
  box.id = "hps667-tile-filters";
  box.setAttribute("aria-hidden", "true");
  box.style.cssText = "position:absolute;width:0;height:0;overflow:hidden;pointer-events:none";
  box.innerHTML = `<svg width="0" height="0" focusable="false"><defs>${filterSvg("hps667-day", TILE_FILTERS_667.day)}${filterSvg("hps667-night", TILE_FILTERS_667.night)}</defs></svg><style>${TILES_CSS_667}</style>`;
  document.body.appendChild(box);
}
