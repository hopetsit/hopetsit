// 24/09/2026 — LOT B (site) : LA LÉGENDE DE LA NOUVELLE PAWMAP, source unique
// pour la carte connectée (/map) et la carte sans compte (/pawmap et accueil).
// Norme : ~/hopetsit-social/LEGENDE_PAWMAP.md (validée par Daniel le 23/09).
//
// Règle : une FORME par famille, la couleur ne fait que préciser.
//   rond = personne (icône du rôle) · goutte = lieu · carré = groupe de lieux
//   noir et or = PawSpot · rose = ami · couronne or = Paw Premium
//   PawBoost = lueur TURQUOISE qui respire + fusée (jamais l'or).
//
// Ce module ne dépend pas de Leaflet : il produit du HTML (chaînes) que les
// composants carte enveloppent dans un L.divIcon. Il est aussi utilisé par la
// fenêtre « ? » (légende en images) — les mêmes dessins, pas des copies.

import { pinsOnAvatarHtml, type Pins1910 } from "./pins1910";

export const ROLE_COLOR = {
  owner: "#CF3A0B",
  sitter: "#215DEB",
  walker: "#078A3C",
} as const;
export type RoleKey = keyof typeof ROLE_COLOR;

export const PAWFOLLOW_VIOLET = "#FC4076";
export const PAWBOOST_TURQUOISE = "#1C53D4";
export const PREMIUM_GOLD = "#FFB437";
export const INK = "#210702";
export const FRIEND_PINK = "#FD729A";
export const REPORT_RED = "#E22F2F";

export function roleKey(role: string | undefined | null): RoleKey {
  const r = (role || "").toLowerCase();
  if (r === "sitter") return "sitter";
  if (r === "walker") return "walker";
  return "owner";
}

// ── 26/09/2026 (PawMap 590, handoff « boutons et profil PawMap ») ───────────
// Mêmes valeurs que l'app (frontend/lib/views/map/widgets/pawmap_pins.dart,
// pawmap_jewel.dart, pawmap_discreet.dart).

/** Anneau des photos : dégradé clair → foncé de la couleur du rôle (§4). */
export const RING_GRAD: Record<RoleKey | "friend", [string, string]> = {
  sitter: ["#4B82FF", "#215DEB"],
  walker: ["#09B950", "#078A3C"],
  owner: ["#FD6D1C", "#E53715"],
  friend: ["#FE84A7", "#EA356D"],
};
export function ringGradient(k: RoleKey | "friend"): string {
  const [a, b] = RING_GRAD[k];
  return `linear-gradient(135deg,${a},${b})`;
}
/** Couleur « solide » du rôle (§9) : tracé de balade, libellés, chevrons. */
export const ROLE_SOLID: Record<RoleKey, string> = { owner: "#E53715", sitter: "#2B6AFD", walker: "#078A3C" };

/**
 * Règle des prix (§1) : chacun ne voit que les prix de L'AUTRE côté du
 * marché. Propriétaire (ou visiteur) → tarifs des gardiens / promeneurs ;
 * gardien / promeneur → budgets des demandes des propriétaires. Même règle
 * que `pawMapShowsPriceBubble` de l'app.
 */
export function showsPriceBubble(viewerRole: string | null | undefined, targetRole: string | null | undefined): boolean {
  const v = (viewerRole || "").toLowerCase();
  const t = (targetRole || "").toLowerCase();
  const viewerProvider = v === "sitter" || v === "walker";
  if (t === "owner") return viewerProvider;
  if (t === "sitter" || t === "walker") return !viewerProvider;
  return false;
}

// Icônes Material (maison, marcheur) en SVG : dessinées dans les épingles
// sans attendre la police d'icônes.
const MS_HOME = '<path d="M10 19v-5h4v5c0 .55.45 1 1 1h3c.55 0 1-.45 1-1v-7h1.7c.46 0 .68-.57.33-.87L12.67 3.6c-.38-.34-.96-.34-1.34 0l-8.36 7.53c-.34.3-.13.87.33.87H5v7c0 .55.45 1 1 1h3c.55 0 1-.45 1-1z"/>';
const MS_WALK = '<path d="M13.5 5.5c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zM9.8 8.9 7 23h2.1l1.8-8 2.1 2v6h2v-7.5l-2.1-2 .6-3C14.8 12 16.8 13 19 13v-2c-1.9 0-3.5-1-4.3-2.4l-1-1.6c-.4-.6-1-1-1.7-1-.3 0-.5.1-.8.1L6 8.3V13h2V9.6l1.8-.7"/>';
export const POPPINS = "Poppins,Inter,system-ui,sans-serif";

/**
 * Bulle de prix (§1) posée AU-DESSUS d'un rond de `discSize` px : couleur du
 * service (gardien bleu + maison, promeneur vert + marcheur, demande orange +
 * maison), 22 px de haut, contour blanc 2 px, pointe 10 × 6 foncée.
 */
export function priceBubbleHtml(text: string, service: string, discSize: number, lift = 0): string {
  const k = roleKey(service);
  const [a, b] = RING_GRAD[k];
  const icon = k === "walker" ? MS_WALK : MS_HOME;
  return `<span data-pin-extra="" style="position:absolute;bottom:${discSize + 3 + lift}px;left:50%;transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;">`
    + `<span style="height:22px;padding:0 8px;border-radius:8px;background:linear-gradient(135deg,${a},${b});color:#fff;display:inline-flex;align-items:center;gap:4px;font:700 11.5px/1 ${POPPINS};white-space:nowrap;box-shadow:0 0 0 2px #fff,0 5px 10px -4px rgba(106,29,4,.45);">`
    + `<svg viewBox="0 0 24 24" width="11" height="11" fill="#fff" aria-hidden="true">${icon}</svg>${escapeHtml(text)}</span>`
    + `<svg viewBox="0 0 10 6" width="10" height="6" style="display:block;margin-top:1px;" aria-hidden="true"><path d="M0 0h10L5 6z" fill="${b}"/></svg></span>`;
}

/**
 * 27/09 (Daniel, règle validée le 26/09) — gardien ET promeneur : UNE bulle
 * bicolore bleu → vert « 🏠 20 € · 🐾 12 € », comme l'app 594. Même gabarit
 * que priceBubbleHtml (22 px, contour blanc, pointe foncée).
 */
export function priceDuoBubbleHtml(sitterText: string, walkerText: string, discSize: number, lift = 0): string {
  const [sa] = RING_GRAD.sitter;
  const [, wb] = RING_GRAD.walker;
  const ic = (d: string) => `<svg viewBox="0 0 24 24" width="11" height="11" fill="#fff" aria-hidden="true">${d}</svg>`;
  return `<span data-pin-extra="" style="position:absolute;bottom:${discSize + 3 + lift}px;left:50%;transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;">`
    + `<span style="height:22px;padding:0 8px;border-radius:8px;background:linear-gradient(90deg,${sa},${RING_GRAD.sitter[1]} 45%,${RING_GRAD.walker[0]} 55%,${wb});color:#fff;display:inline-flex;align-items:center;gap:4px;font:700 11.5px/1 ${POPPINS};white-space:nowrap;box-shadow:0 0 0 2px #fff,0 5px 10px -4px rgba(106,29,4,.45);">`
    + `${ic(MS_HOME)}${escapeHtml(sitterText)}<span style="opacity:.8;">·</span>${ic(MS_WALK)}${escapeHtml(walkerText)}</span>`
    + `<svg viewBox="0 0 10 6" width="10" height="6" style="display:block;margin-top:1px;" aria-hidden="true"><path d="M0 0h10L5 6z" fill="${RING_GRAD.sitter[1]}"/></svg></span>`;
}

/** Étiquette du prénom sous un rond (§4) : 20 px, fond blanc (sombre : encre chaude). */
function nameTagHtml(text: string, top: number, dark?: boolean): string {
  return `<span data-pin-extra="" style="position:absolute;top:${top}px;left:50%;transform:translateX(-50%);height:20px;display:inline-flex;align-items:center;padding:0 8px;border-radius:10px;white-space:nowrap;max-width:160px;overflow:hidden;background:${dark ? "rgba(33,7,2,.95)" : "#fff"};color:${dark ? "#FFEEE2" : "#210702"};font:600 10.5px/1 ${POPPINS};box-shadow:0 2px 6px -1px rgba(106,29,4,.35);">${escapeHtml(text)}</span>`;
}

/** Coche bleue « identité vérifiée » (15 px, en bas à gauche). */
/** 02/10 (609, Daniel) — « Identité vérifiée » : coche bleue cerclée de blanc,
 *  EN BAS À DROITE (CONTRAT_609_verifie, PAM) ; couronne en haut à droite,
 *  fusée en bas à gauche, et le point « en ligne » passe en HAUT À GAUCHE. */
export function verifiedBadge(): string {
  return `<span data-verified-badge="" style="position:absolute;bottom:-2px;right:-2px;width:16px;height:16px;border-radius:50%;background:#2B6AFD;border:2px solid #fff;display:flex;align-items:center;justify-content:center;box-sizing:border-box;box-shadow:0 1px 3px rgba(106,29,4,.35);"><svg viewBox="0 0 24 24" width="10" height="10" fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span>`;
}

// ── Icônes blanches des rôles (mêmes sens que l'accueil de l'app) ──────────
// propriétaire = patte · gardien = maison · promeneur = personnage qui marche.
// Trait/formes sur grille 24, remplies en blanc (lisibles à 34 px).
export const ROLE_GLYPH: Record<RoleKey, string> = {
  owner:
    '<svg viewBox="0 0 24 24" fill="#fff" aria-hidden="true"><ellipse cx="12" cy="15.6" rx="4.6" ry="3.7"/><ellipse cx="5.3" cy="10.9" rx="2" ry="2.6"/><ellipse cx="9.4" cy="7.4" rx="2" ry="2.7"/><ellipse cx="14.6" cy="7.4" rx="2" ry="2.7"/><ellipse cx="18.7" cy="10.9" rx="2" ry="2.6"/></svg>',
  sitter:
    '<svg viewBox="0 0 24 24" fill="#fff" aria-hidden="true"><path d="M12 3.2 3 10.6V20a1.4 1.4 0 0 0 1.4 1.4h5V15h5.2v6.4h5A1.4 1.4 0 0 0 21 20v-9.4z"/></svg>',
  walker:
    '<svg viewBox="0 0 24 24" fill="#fff" aria-hidden="true"><circle cx="13.2" cy="4.3" r="2.2"/><path d="M9.6 21.5l1.6-6.6 2.1 2v4.6h2.2v-6.1l-2.3-2.2.7-3.3c1.1 1.4 2.7 2.3 4.6 2.3V10c-1.6 0-2.9-.8-3.6-2.1l-1-1.6c-.4-.6-1-1-1.7-1-.3 0-.6.1-.8.2L7 7.6v4.6h2.2V9l1.7-.7-1.6 8.1-3.9-.8-.4 2.1z"/></svg>',
};

// Lieux (POI OpenStreetMap + HoPetSit) : une couleur PAR TYPE, jamais une
// couleur réservée de la carte (rôles, PawFollow, PawBoost, or, rose). Eau,
// parc et plage prennent un bleu-vert PLUS SOMBRE et plein (légende).
export const PLACE_COLOR: Record<string, string> = {
  vet: "#C22323",
  shop: "#945000",
  groomer: "#E23069",
  park: "#066B32",
  beach: "#123B9C",
  water: "#103288",
  trainer: "#B86B00",
  hotel: "#1B51CE",
  restaurant: "#C63809",
  other: "#6A3825",
};

// Icône blanche par type de lieu (trait 2, grille 24).
export const PLACE_GLYPH: Record<string, string> = {
  vet: '<path d="M10 3h4v7h7v4h-7v7h-4v-7H3v-4h7z"/>',
  shop: '<path d="M4 7h16l-1 13H5zM8 7V5a4 4 0 0 1 8 0v2h-2V5a2 2 0 0 0-4 0v2z"/>',
  groomer:
    '<path d="M8.5 3a3.5 3.5 0 1 1-2.4 6l3.6 3.6 3.6-3.6a3.5 3.5 0 1 1 1.4 1.4L11.4 14l4.8 4.8-1.4 1.4-4.8-4.8-4.8 4.8-1.4-1.4L8.6 14 4.9 10.3A3.5 3.5 0 0 1 8.5 3z"/>',
  park: '<path d="M12 2 5.5 11h3L4 17h6.5v5h3v-5H20l-4.5-6h3z"/>',
  beach:
    '<path d="M3 17c2 0 2 1.5 4 1.5s2-1.5 4-1.5 2 1.5 4 1.5 2-1.5 4-1.5 2 1.5 4 1.5v2c-2 0-2-1.5-4-1.5s-2 1.5-4 1.5-2-1.5-4-1.5-2 1.5-4 1.5-2-1.5-4-1.5zM12 3a6 6 0 0 1 6 6h-2l-3-3v9h-2V6L8 9H6a6 6 0 0 1 6-6z"/>',
  water:
    '<path d="M12 2.5c3.5 4.5 6 7.9 6 11.3A6 6 0 0 1 6 13.8c0-3.4 2.5-6.8 6-11.3z"/>',
  trainer:
    '<path d="M4 6h3v12H4zm13 0h3v12h-3zM8 10h8v4H8zm-6 1h2v2H2zm18 0h2v2h-2z"/>',
  hotel:
    '<path d="M3 5h2v10h6V9h8a2 2 0 0 1 2 2v9h-2v-3H5v3H3zM7 9a2 2 0 1 1 0 4 2 2 0 0 1 0-4z"/>',
  restaurant:
    '<path d="M7 2h2v6a2 2 0 0 0 2-2V2h2v4a4 4 0 0 1-3 3.9V22H8V9.9A4 4 0 0 1 5 6V2h2zm10 0c1.7 0 3 2.2 3 5s-1.3 5-3 5v10h-2V2z"/>',
  other: '<circle cx="12" cy="12" r="4"/>',
};

// Types de PawSpot : liseré à la couleur du type sur la goutte noire.
export const SPOT_COLOR: Record<string, string> = {
  path_walk: "#0F3083",
  chill: "#1B51CE",
  playground: "#C22323",
  swimming: "#123B9C",
  food_cafe: "#945000",
  other: "#E23069",
};

const SPOT_GLYPH: Record<string, string> = {
  path_walk: PLACE_GLYPH.park,
  chill: '<path d="M4 12h16v2H4zm2 3h12l-1 5H7zM8 4h8l1 7H7z"/>',
  playground: '<circle cx="12" cy="12" r="6"/>',
  swimming: PLACE_GLYPH.water,
  food_cafe: '<path d="M4 6h12v6a5 5 0 0 1-10 0V6h-2zm12 2h2a2 2 0 0 1 0 4h-2zM3 19h16v2H3z"/>',
  other: '<circle cx="12" cy="12" r="4"/>',
};

// ── Floutage ~1 km : PORT EXACT de backend/src/utils/coarseLocation.js ──────
// Pour la carte sans compte : les routes publiques renvoient la position du
// prestataire ; on l'arrondit AVANT tout affichage, avec la même grille et le
// même décalage déterministe que le serveur (erreur max ≈ 0,7 km).
export const WORLD_APPROX_KM = 1;
const KM_PER_DEG_LAT = 111.32;
function jitterKm(idStr: string): [number, number] {
  let h = 0;
  for (let i = 0; i < idStr.length; i += 1) h = (h * 31 + idStr.charCodeAt(i)) | 0;
  const a = ((h & 0xffff) / 0xffff - 0.5) * 0.4;
  const b = (((h >> 16) & 0xffff) / 0xffff - 0.5) * 0.4;
  return [a, b];
}
/** Renvoie [lat, lng] flouté (grille ~1 km + décalage stable ±0,2 km). */
export function blurLatLng(lat: number, lng: number, idStr: string): [number, number] {
  const cosLat = Math.max(0.05, Math.cos((lat * Math.PI) / 180));
  const stepLat = WORLD_APPROX_KM / KM_PER_DEG_LAT;
  const stepLng = WORLD_APPROX_KM / (KM_PER_DEG_LAT * cosLat);
  const [kLng, kLat] = jitterKm(String(idStr || ""));
  const outLat = Math.round(lat / stepLat) * stepLat + kLat / KM_PER_DEG_LAT;
  const outLng = Math.round(lng / stepLng) * stepLng + kLng / (KM_PER_DEG_LAT * cosLat);
  return [Math.round(outLat * 1e5) / 1e5, Math.round(outLng * 1e5) / 1e5];
}

// ── Petits morceaux réutilisés ───────────────────────────────────────────────
/** Couronne Paw Premium : or, contour noir, en haut à droite du rond. */
export function crownBadge(size: number): string {
  const r = Math.round(size / 2);
  return `<span style="position:absolute;top:-${Math.round(size * 0.35)}px;right:-${Math.round(size * 0.3)}px;width:${size}px;height:${size}px;border-radius:50%;background:${PREMIUM_GOLD};border:1.5px solid ${INK};display:flex;align-items:center;justify-content:center;box-shadow:0 1px 3px rgba(106,29,4,.35);"><svg viewBox="0 0 24 24" width="${r + 2}" height="${r + 2}" fill="${INK}" aria-hidden="true"><path d="M3 8l4.5 4L12 5l4.5 7L21 8l-1.6 10H4.6z"/></svg></span>`;
}
/** Fusée PawBoost : blanche sur pastille turquoise, en bas à gauche. */
export function rocketBadge(size: number, bottomPx?: number): string {
  // 607 — sur MON rond, remontée (bottom -1) : elle mordait l'étiquette « Moi ».
  return `<span style="position:absolute;bottom:${bottomPx ?? -Math.round(size * 0.25)}px;left:-${Math.round(size * 0.3)}px;width:${size}px;height:${size}px;border-radius:50%;background:${PAWBOOST_TURQUOISE};border:1.5px solid #fff;display:flex;align-items:center;justify-content:center;box-shadow:0 1px 3px rgba(106,29,4,.3);"><svg viewBox="0 0 24 24" width="${Math.round(size * 0.62)}" height="${Math.round(size * 0.62)}" fill="#fff" aria-hidden="true"><path d="M14.5 2.5c3.3 0 6.4 1.6 7 4-3.2 6.4-6.7 9.6-9.7 11.2l-3.5-3.5C10 11.2 11.3 6 14.5 2.5zM8 14.7 4.4 13c1-2.2 2.4-3.9 4.1-5.1zM9.3 16 11 19.6c2.2-1 3.9-2.4 5.1-4.1zM4 20c1.1-2.6 2.2-3.5 3.6-3.6.2 1.4-.9 2.5-3.6 3.6zM15 7a1.6 1.6 0 1 0 0 3.2A1.6 1.6 0 0 0 15 7z"/></svg></span>`;
}
/** Point vert « en ligne / en direct » en bas à droite. */
export function onlineDot(size: number, online: boolean, topLeft = false, out = 0): string {
  // 641 — `out` : le point sort de `out` px sur l'anneau (petit rond d'un ami : il ne mange plus la photo).
  return `<span style="position:absolute;${topLeft ? "top:0;left:0" : out ? `bottom:-${out}px;right:-${out}px` : "bottom:0;right:0"};width:${size}px;height:${size}px;border-radius:50%;border:2px solid #fff;background:${online ? "#078A3C" : "#C63809"};box-shadow:0 1px 3px rgba(106,29,4,.3);"></span>`;
}
/** Œil barré noir (mode « amis seulement »), en bas à DROITE de MON rond.
 *  607 (PAM) — il était en bas à gauche, empilé sur la fusée PawBoost. */
function eyeOffBadge(size: number): string {
  return `<span style="position:absolute;bottom:-1px;right:-${Math.round(size * 0.3)}px;width:${size}px;height:${size}px;border-radius:50%;background:${INK};border:1.5px solid #fff;display:flex;align-items:center;justify-content:center;"><svg viewBox="0 0 24 24" width="${Math.round(size * 0.65)}" height="${Math.round(size * 0.65)}" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M3 3l18 18M10.6 5.3A10.5 10.5 0 0 1 12 5.2c5 0 8.6 4.2 9.6 6.8-.4 1-1.2 2.3-2.4 3.5M6.6 6.6C4.3 8.1 2.9 10.4 2.4 12c1 2.6 4.6 6.8 9.6 6.8 1.7 0 3.2-.4 4.5-1.1M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg></span>`;
}

export function boostGlowStyle(active: boolean): string {
  // Une seule chose animée sur la carte : la lueur turquoise du boost respire.
  // `hps-breathe` est déclaré par les composants carte (balise <style>), et
  // s'éteint avec « réduire les animations » (halo fixe).
  return active
    // 2910 (BOB, Daniel : « le bleu est légèrement pas voyant ») — liseré blanc puis anneau
    // turquoise PLEIN de 4 px et lueur plus large : le profil boosté se repère d'un coup d'œil.
    // 30/10 (LEO, Daniel : « les halos bleu, turquoise et violet ne sont pas assez voyants ») — liseré blanc 3 px,
    // anneau turquoise PLEIN de 5 px, lueur large ; la respiration va de 5 à 7 px d'anneau et double la lueur.
    ? `box-shadow:0 0 0 3px #fff,0 0 0 8px ${PAWBOOST_TURQUOISE},0 0 32px 12px rgba(28,83,212,.9),0 2px 6px rgba(106,29,4,.35);animation:hps-breathe 1.6s ease-in-out infinite;`
    : "";
}

// ── Les formes ───────────────────────────────────────────────────────────────
export type MemberPinOptions = {
  role: string;
  premium?: boolean;
  boosted?: boolean;
  /** halo PawFollow (suivi en direct) — PawBoost passe devant. */
  pawFollow?: boolean;
  online?: boolean | null;
  /** Prix « dès » affiché sous le rond au zoom rue. */
  priceLabel?: string | null;
  /** Zoom rue : « Prénom · rôle · prix » (remplace priceLabel s'il est donné). */
  caption?: string | null;
  /** Photo du membre (sinon l'icône du rôle). */
  avatar?: string | null;
  size?: number;
  /** 25/09 (PawMap 585) — TOUS les rôles de la personne, celui du point
   *  d'abord : 2 ou 3 rôles = double (triple) liseré aux couleurs des rôles. */
  roles?: string[] | null;
  /** 590 — bulle de prix au-dessus du rond (règle §1 appliquée par l'appelant). */
  priceBubble?: string | null;
  /** 27/09 — gardien + promeneur : bulle double [prix gardien, prix promeneur] (passe devant priceBubble). */
  priceDuo?: [string, string] | null;
  /** 590 — étiquette sous le rond sur fond sombre (mode nuit). */
  dark?: boolean;
  /** 590 — coche bleue « identité vérifiée ». */
  verified?: boolean;
  /** 19/10 (618 §B) — pins podium / « 1er Ambassadeur » (null = rien). */
  pins?: Pins1910 | null;
};

/**
 * Liserés supplémentaires d'une personne à plusieurs rôles : un anneau
 * blanc fin puis un anneau plein à la couleur de chaque rôle suivant
 * (propriétaire orange foncé, gardien bleu, promeneur vert). Rien pour un
 * seul rôle. Couleurs PLEINES (jamais d'opacité : zéro gris).
 */
export function extraRoleRings(roles: string[] | null | undefined, all = false): string {
  const keys = [...new Set((roles || []).map(roleKey))];
  if (keys.length < 2) return "";
  const parts: string[] = [];
  let r = 0;
  for (const k of all ? keys : keys.slice(1)) {
    parts.push(`0 0 0 ${r + 2}px #fff`, `0 0 0 ${r + 5}px ${ROLE_COLOR[k]}`);
    r += 5;
  }
  return parts.join(",");
}

/**
 * 27/09 (Daniel) — plus d'anneaux de rôle empilés : le CONTOUR de la photo
 * porte les rôles, comme le bouton « Profil ». 1 rôle = son dégradé ; 2 ou 3
 * = contour bicolore / tricolore, ordre fixe propriétaire → gardien → promeneur.
 */
export function rolesRingGradient(roles: string[] | null | undefined, fallback: RoleKey): string {
  const order: RoleKey[] = ["owner", "sitter", "walker"];
  const set = new Set((roles || []).map(roleKey));
  const ks = order.filter((k) => set.has(k));
  if (ks.length < 2) return ringGradient(ks[0] ?? fallback);
  const n = ks.length;
  const stops = ks.flatMap((k, i) => [`${ROLE_COLOR[k]} ${((i / n) * 100).toFixed(0)}%`, `${ROLE_COLOR[k]} ${(((i + 1) / n) * 100).toFixed(0)}%`]);
  return `linear-gradient(135deg,${stops.join(",")})`;
}
/** 27/09 — halo ROSE d'un ami (un seul halo : PawBoost > PawFollow > ami). */
export const FRIEND_GLOW = "box-shadow:0 0 0 4px rgba(253,86,134,.40),0 0 14px 4px rgba(253,86,134,.62),0 3px 8px rgba(106,29,4,.35);";
/** 640 — halo rose NET d'un ami en photo (liseré blanc 3 px, anneau rose plein 4 px, lueur) — même rose que l'app (#FF86A9). */
export const FRIEND_GLOW_640 = "box-shadow:0 0 0 3px #fff,0 0 0 7px #FF86A9,0 0 18px 6px rgba(255,134,169,.6),0 3px 8px rgba(106,29,4,.35);";
/**
 * 641 (PAM, Daniel 10/11 : « les pastilles amis sont trop grandes, juste un peu plus grosses que les
 * pastilles normales ») — la photo d'un ami passe de 56 à 30 px : avec son liseré blanc (1 px) et son anneau
 * rose (2 px), elle mesure 36 px tout compris, soit +12,5 % d'une pastille normale (32 px). « Moi » reste à 56.
 * Coupe-circuit : `false` = dessin 640 exact (56 px). Jumeau de `kPawFriendSmall641` côté app.
 */
export const FRIEND_SMALL_641 = true;
/** Diamètre de la photo d'un ami en petit format (36 px avec le liseré et l'anneau rose). */
// 11/11 (BOB, Daniel : « la pastille amis légèrement plus grande ») — 30 → 34 : 40 px tout compris (36 avant).
export const FRIEND_PX_641 = 34;
/**
 * 11/11 (BOB, Daniel : « ajuste ma pastille à la même taille que amis ») — « Moi » passe de 56 à 40 px,
 * soit exactement la taille d'un ami avec son anneau rose (34 + 2 × 3). SITE SEULEMENT pour l'instant :
 * l'app suivra au build 642. Coupe-circuit : `false` = « Moi » à 56 px comme avant.
 */
export const ME_SMALL_1111 = true;
export const ME_PX_1111 = ME_SMALL_1111 ? FRIEND_PX_641 + 6 : 56;
/** Diamètre passé à `photoPinHtml` pour un ami : 30 (641) ou 56 (640, coupe-circuit). */
export const FRIEND_PHOTO_PX_641 = FRIEND_SMALL_641 ? FRIEND_PX_641 : 56;
/** 641 — halo rose d'un ami en petit format : liseré blanc 1 px, anneau rose plein 2 px, lueur courte. */
export const FRIEND_GLOW_641 = "box-shadow:0 0 0 1px #fff,0 0 0 3px #FF86A9,0 0 10px 5px rgba(255,134,169,.55),0 2px 5px rgba(106,29,4,.3);";
const HEART_640 = '<path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/>';
/** 640 — cœur d'un ami, coin haut gauche de sa photo (20 px, dégradé rose, liseré blanc). */
export function friendHeartBadge640(size = 20, offset = -4): string {
  const g = Math.round(size * 0.55);
  return `<span data-heart-640="" style="position:absolute;left:${offset}px;top:${offset}px;width:${size}px;height:${size}px;border-radius:50%;display:flex;align-items:center;justify-content:center;background:linear-gradient(135deg,#FC4076,#E02F68);box-shadow:0 0 0 1.5px #fff,0 1px 3px rgba(106,29,4,.3);z-index:2;pointer-events:none;"><svg viewBox="2 3 20 18.35" width="${g}" height="${Math.round(g * 0.92)}" fill="#fff" aria-hidden="true" style="display:block;">${HEART_640}</svg></span>`;
}

/**
 * Autre membre : LE plus visible de la carte (25/09, PawMap 584 — même règle
 * que l'app). Rond 46 px avec SA PHOTO quand elle existe (anneau 3 px à la
 * couleur du rôle + liseré blanc), sinon la couleur du rôle et son icône
 * blanche. Au zoom rue, « Prénom · rôle · prix » sous le rond.
 */
export function memberPinHtml(o: MemberPinOptions): string {
  const key = roleKey(o.role);
  const size = o.size ?? 46;
  const grad = ringGradient(key);
  // 27/09 — contour aux couleurs de TOUS les rôles (plus d'anneaux en plus).
  const outer = rolesRingGradient(o.roles, key);
  const glow = o.boosted
    ? boostGlowStyle(true)
    : o.pawFollow
      ? `box-shadow:0 0 0 4px rgba(251,64,118,.35),0 0 14px 4px rgba(251,64,118,.55),0 3px 8px rgba(106,29,4,.35);`
      : `box-shadow:0 5px 12px -4px rgba(106,29,4,.5);`;
  // 590 — sous le rond : le PRÉNOM seul (le prix part dans la bulle au-dessus).
  const captionText = o.caption || (o.priceBubble || o.priceDuo ? "" : o.priceLabel || "");
  const caption = captionText ? nameTagHtml(captionText, size + 4, o.dark) : "";
  // 25/10 (622, Daniel : « bulles coupées ») — la couronne (en haut à droite) et les pins (en haut à
  // gauche) dépassent du rond : la bulle de prix monte d'autant, elle ne passe plus jamais dessous.
  const lift = bubbleLift622(o.premium, o.pins);
  const bubble = o.priceDuo ? priceDuoBubbleHtml(o.priceDuo[0], o.priceDuo[1], size, lift) : o.priceBubble ? priceBubbleHtml(o.priceBubble, key, size, lift) : "";
  // L'icône du rôle reste DESSOUS la photo : si la photo tarde ou échoue,
  // on voit l'icône, jamais un disque vide.
  const glyphBox = `<span style="position:absolute;inset:${Math.round(size * 0.18)}px;display:block;">${ROLE_GLYPH[key]}</span>`;
  // 590 (§4) — photo : anneau 3 px en DÉGRADÉ du rôle, liseré blanc 2 px,
  // puis la photo ; sans photo : disque en dégradé du rôle + icône blanche.
  const body = o.avatar
    ? `<div style="position:relative;width:100%;height:100%;border-radius:50%;border:2px solid #fff;background:${grad};overflow:hidden;box-sizing:border-box;">${glyphBox}<img src="${escapeHtml(o.avatar)}" alt="" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block;" onerror="this.style.display='none'" /></div>`
    : ROLE_GLYPH[key];
  const disc = o.avatar
    ? `padding:3px;`
    : `padding:${Math.round(size * 0.2)}px;border:2.5px solid #fff;`;
  // 27/09 — les liserés concentriques des autres rôles sont RETIRÉS : ils
  // recouvraient la lueur PawBoost. Les rôles sont dans le contour (`outer`).
  return `<div style="position:relative;width:${size}px;height:${size}px;"><div style="width:${size}px;height:${size}px;border-radius:50%;background:${o.avatar ? outer : grad};${disc}${glow}display:flex;align-items:center;justify-content:center;box-sizing:border-box;position:relative;overflow:hidden;">${body}</div>${o.premium ? crownBadge(20) : ""}${o.boosted ? rocketBadge(18) : ""}${o.verified ? verifiedBadge() : ""}${o.online === true || o.online === false ? onlineDot(12, o.online, !!o.verified) : ""}${pinsOnAvatarHtml(o.pins, size, { leftMiddle: !!o.verified && (o.online === true || o.online === false) })}${caption}${bubble}</div>`;
}

/** 25/10 (622) — hauteur dont la bulle de prix monte au-dessus d'une couronne (≈ 35 % de 22 px) ou des pins. */
export function bubbleLift622(premium?: boolean | null, pins?: unknown): number {
  return premium ? 9 : pins ? 7 : 0;
}

/** Échappe une chaîne insérée dans le HTML d'une épingle (nom, URL). */
export function escapeHtml(v: string): string {
  return String(v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);
}

export type PhotoPinOptions = {
  role: string;
  name: string;
  avatar?: string | null;
  premium?: boolean;
  boosted?: boolean;
  pawFollow?: boolean;
  online?: boolean | null;
  /** « Moi » : anneau du rôle, 56 px, étiquette. */
  me?: boolean;
  meLabel?: string;
  /** Mode « amis seulement » (moi seulement) : anneau pointillé + œil barré. */
  friendsOnly?: boolean;
  /** 25/09 — ami SUIVI en direct : auréole violette PawFollow qui respire. */
  followed?: boolean;
  /** 25/09 — partage actif mais 2-10 min sans signal : « signal perdu ». */
  lost?: boolean;
  /** Petite étiquette sous le rond (« signal perdu », « Prénom »). */
  caption?: string | null;
  /** 25/09 (585) — ami à plusieurs rôles : liserés des rôles autour du rose. */
  roles?: string[] | null;
  /** 590 — bulle de prix au-dessus du rond (règle §1 appliquée par l'appelant). */
  priceBubble?: string | null;
  /** 27/09 — gardien + promeneur : bulle double [prix gardien, prix promeneur] (passe devant priceBubble). */
  priceDuo?: [string, string] | null;
  /** 590 — étiquette sur fond sombre (mode nuit). */
  dark?: boolean;
  /** 607 — « Vu il y a … » posé AU-DESSUS du rond (la place dessous est prise). */
  captionAbove?: boolean;
  /** 19/10 (618 §B) — pins podium / « 1er Ambassadeur » (null = rien). */
  pins?: Pins1910 | null;
  /** 640 — diamètre du rond (défaut : 56 pour « moi », 50 pour un ami). */
  size?: number;
  /** 640 — ami : halo rose net + cœur en haut à gauche (seulement si le halo est bien celui de l'ami). */
  heart?: boolean;
};

function initials(name: string): string {
  return (name || "?")
    .split(/\s+/)
    .map((w) => w[0] || "")
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

/** Ami (44, anneau rose) ou Moi (56, anneau du rôle + « Moi »). */
export function photoPinHtml(o: PhotoPinOptions): string {
  const key = roleKey(o.role);
  const color = ROLE_COLOR[key];
  const size = o.size && o.size > 0 ? o.size : o.me ? 56 : 50;
  // 640 — le cœur ne s'affiche que si le halo est celui de l'ami (jamais sur moi, ni sous un halo boost / PawFollow / suivi).
  const heartOn = !!o.heart && !o.me && !o.followed && !o.boosted && !o.pawFollow;
  // 641 — petit format d'un ami (photo 30 px) : anneaux, badges et cœur réduits ; « moi » aussi depuis le 11/11 (ME_SMALL_1111).
  const small = FRIEND_SMALL_641 && (o.me ? ME_SMALL_1111 && size <= ME_PX_1111 : size <= FRIEND_PX_641);
  const ring = o.me ? color : FRIEND_PINK;
  const ringStyle = o.friendsOnly ? "dashed" : "solid";
  // 27/09 — UN seul halo. 30/09 (Daniel, « t'es pas violet ») : la personne
  // que JE suis en direct est TOUJOURS violette, même boostée (la fusée
  // reste) ; pour les autres : PawBoost > PawFollow > ami (rose). Même règle
  // que l'app (`pickPhotoHalo`, pawmap_pins.dart).
  // 30/10 (LEO, Daniel) — violet PawFollow : liseré blanc 3 px, anneau violet PLEIN 5 px, lueur large (suivi : respire).
  const glow = o.followed
    ? `box-shadow:0 0 0 3px #fff,0 0 0 8px ${PAWFOLLOW_VIOLET},0 0 28px 10px rgba(251,64,118,.8);animation:hps-follow 1.8s ease-in-out infinite;`
    : o.boosted
      ? boostGlowStyle(true)
      : o.pawFollow
        ? `box-shadow:0 0 0 3px #fff,0 0 0 8px ${PAWFOLLOW_VIOLET},0 0 24px 9px rgba(251,64,118,.7),0 3px 8px rgba(106,29,4,.35);`
        : o.me
          ? `box-shadow:0 3px 8px rgba(106,29,4,.35);`
          : heartOn
            ? small
              ? FRIEND_GLOW_641
              : FRIEND_GLOW_640
            : FRIEND_GLOW;
  // 18/10 (BOB, capture de Daniel) — photo introuvable (Cloudinary coupé :
  // « cloud_name … is disabled ») : le navigateur dessinait l'icône « image
  // cassée » dans le rond. Les initiales restent DESSOUS la photo et
  // reprennent la place dès que l'image échoue (onerror). Une adresse qui
  // n'est pas une URL http(s) ou un chemin du site est ignorée.
  const avatarUrl = typeof o.avatar === "string" && /^(https?:\/\/|\/)/.test(o.avatar) ? o.avatar : "";
  const initialsSpan = `<span style="color:#fff;font:700 ${Math.round((size * (o.me ? 18 : 16)) / (o.me ? 56 : 50))}px/1 Inter,system-ui,sans-serif;">${escapeHtml(initials(o.name))}</span>`;
  const inner = avatarUrl
    ? `${initialsSpan}<img src="${escapeHtml(avatarUrl)}" alt="" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;border-radius:50%;display:block;" onerror="this.style.display='none'" />`
    : initialsSpan;
  const label = o.me
    ? `<span style="position:absolute;top:${size + 3}px;left:50%;transform:translateX(-50%);background:${INK};color:#fff;border-radius:999px;padding:1px 8px;font:700 11px/1.3 Inter,system-ui,sans-serif;white-space:nowrap;">${escapeHtml(o.meLabel || "Moi")}</span>`
    : o.caption
      ? `<span style="position:absolute;${o.captionAbove ? "bottom" : "top"}:${size + (small ? 5 : 3)}px;left:50%;transform:translateX(-50%);background:${o.lost ? "#FFF5E1" : "#fff"};color:${o.lost ? "#AB2F06" : color};border:1.5px solid ${o.lost ? "#E63815" : FRIEND_PINK};border-radius:999px;padding:1px 8px;font:700 11px/1.3 Inter,system-ui,sans-serif;white-space:nowrap;box-shadow:0 1px 4px rgba(106,29,4,.25);">${escapeHtml(o.caption)}</span>`
      : "";
  // 27/09 — plus d'anneaux de rôle empilés autour d'un ami : son contour
  // porte ses rôles, le rose passe dans le halo (FRIEND_GLOW).
  const ringLayer = "";
  const lift = bubbleLift622(o.premium, o.pins);
  const bubble = o.priceDuo ? priceDuoBubbleHtml(o.priceDuo[0], o.priceDuo[1], size, lift) : o.priceBubble ? priceBubbleHtml(o.priceBubble, key, size, lift) : "";
  // 590 (§4) — anneau 3 px en DÉGRADÉ (rose pour un ami, rôle pour moi),
  // liseré blanc 2 px, puis la photo. Mode « amis seulement » : anneau
  // pointillé plein, comme avant (il doit se lire d'un coup d'œil).
  // 27/09 — Daniel : pointillés invisibles sur le web : le fond (même couleur
  // que l'anneau) passait sous la bordure et bouchait les trous →
  // background-clip:padding-box, les trous laissent voir la carte.
  // 641 — petit format : anneau de rôle 2 px + liseré blanc 1 px (photo 24 px) ; cœur 16 px centré sur
  // l'anneau rose, coin haut gauche (décalage -5 px) ; les pins passent en bas à gauche (voir pins1910).
  const grad = o.me ? ringGradient(key) : rolesRingGradient(o.roles && o.roles.length ? o.roles : [key], key);
  const disc = o.friendsOnly
    ? `<div style="width:${size}px;height:${size}px;border-radius:50%;background:${color};background-clip:padding-box;border:3px ${ringStyle} ${ring};${glow}display:flex;align-items:center;justify-content:center;overflow:hidden;box-sizing:border-box;position:relative;">${inner}</div>`
    : `<div style="width:${size}px;height:${size}px;border-radius:50%;background:${grad};padding:${small ? 2 : 3}px;${glow}box-sizing:border-box;"><div style="width:100%;height:100%;border-radius:50%;border:${small ? 1 : 2}px solid #fff;background:${ringGradient(key)};display:flex;align-items:center;justify-content:center;overflow:hidden;box-sizing:border-box;position:relative;">${inner}</div></div>`;
  return `<div style="position:relative;width:${size}px;height:${size}px;">${ringLayer}${disc}${o.premium ? crownBadge(small ? 16 : o.me ? 24 : 22) : ""}${o.boosted ? (o.me ? rocketBadge(small ? 16 : 20, -1) : rocketBadge(small ? 16 : 18)) : ""}${o.friendsOnly && o.me ? eyeOffBadge(small ? 16 : 20) : ""}${!o.me && (o.online === true || o.online === false) ? (small ? onlineDot(10, o.online, false, 2) : onlineDot(13, o.online)) : ""}${heartOn ? (small ? friendHeartBadge640(16, -5) : friendHeartBadge640(20)) : ""}${pinsOnAvatarHtml(o.pins, size, heartOn ? (small ? { bottomLeft: true } : { leftMiddle: true }) : undefined)}${label}${bubble}</div>`;
}

/** Couleur foncée d'un rôle (bas du dégradé 160°, même valeur que l'app). */
export function roleDark(role: string | undefined | null): string {
  const key = roleKey(role);
  return key === "sitter" ? "#1B50CC" : key === "walker" ? "#077A38" : "#A82E06";
}

/** Effectif par rôle d'un groupe (616) : { owner, sitter, walker }. */
export function roleCounts(roles: (string | undefined | null)[]): Record<RoleKey, number> {
  const n: Record<RoleKey, number> = { owner: 0, sitter: 0, walker: 0 };
  for (const r of roles) n[roleKey(r)] += 1;
  return n;
}

/**
 * 616 (site, 15/10, demande Daniel du 14/10 « quesitos du Trivial », même
 * règle que `memberClusterSlices` de l'app) : parts d'un rond de groupe —
 * une part par rôle PRÉSENT (propriétaire → gardien → promeneur),
 * proportionnelle à l'effectif. Sans détail = une seule part « sitter ».
 */
export function memberClusterSlices(counts?: Partial<Record<RoleKey, number>> | null): { role: RoleKey; share: number }[] {
  const out: { role: RoleKey; share: number }[] = [];
  if (counts) {
    const order: RoleKey[] = ["owner", "sitter", "walker"];
    const total = order.reduce((s, k) => s + Math.max(0, counts[k] || 0), 0);
    if (total > 0) for (const k of order) { const v = Math.max(0, counts[k] || 0); if (v > 0) out.push({ role: k, share: v / total }); }
  }
  if (out.length === 0) out.push({ role: "sitter", share: 1 });
  return out;
}

/**
 * Groupe de MEMBRES (25/09, retour de Daniel : « les cadres des groupes et des
 * lieux sont identiques ») : un ROND — comme une personne — liseré blanc ; fin
 * anneau rose s'il contient un ami. Jamais un carré (le carré = groupe de lieux).
 * 616 (15/10) — comme dans l'app : le rond est découpé en PARTS aux couleurs
 * des rôles présents (`counts`, proportionnelles aux effectifs) ; un seul rôle
 * = rond uni au dégradé du rôle. Le nombre est posé sur une pastille blanche
 * au centre, à la couleur foncée du rôle dominant.
 */
export function memberClusterHtml(count: number, dominantRole?: string | null, hasFriend = false, counts?: Partial<Record<RoleKey, number>> | null, priceLabel?: string | null, priceRole: RoleKey = "sitter"): string {
  const inner = memberClusterDiscHtml(count, dominantRole, hasFriend, counts);
  if (!priceLabel) return inner;
  // 25/10 (622, Daniel : « il n'y a pas beaucoup les prix ») — « dès 10 €/jour » sous le rond du
  // groupe : le plus petit tarif RÉEL de ses gardiens (sinon promeneurs), calculé par l'appelant.
  const size = count >= 10 ? 44 : 40;
  return `<div style="position:relative;width:${size}px;height:${size}px;">${inner}<span data-cluster-price="" data-pin-extra="" style="position:absolute;top:${size + 3}px;left:50%;transform:translateX(-50%);height:18px;display:inline-flex;align-items:center;padding:0 7px;border-radius:9px;white-space:nowrap;background:#fff;color:${INK};font:700 10.5px/1 ${POPPINS};box-shadow:0 0 0 1.5px ${ROLE_COLOR[priceRole]},0 2px 6px -1px rgba(106,29,4,.35);">${escapeHtml(priceLabel)}</span></div>`;
}

function memberClusterDiscHtml(count: number, dominantRole?: string | null, hasFriend = false, counts?: Partial<Record<RoleKey, number>> | null): string {
  const label = count > 99 ? "99+" : String(count);
  const slices = memberClusterSlices(counts);
  const dom: RoleKey = counts ? slices.reduce((b, s) => (s.share > b.share ? s : b), slices[0]).role : roleKey(dominantRole || "sitter");
  const c = ROLE_COLOR[dom];
  const dark = roleDark(dom);
  const size = count >= 10 ? 44 : 40;
  const ring = hasFriend ? `box-shadow:0 0 0 2.5px ${FRIEND_PINK},0 3px 8px rgba(106,29,4,.35);` : `box-shadow:0 3px 8px rgba(106,29,4,.35);`;
  if (slices.length === 1) {
    return `<div style="width:${size}px;height:${size}px;border-radius:50%;background:linear-gradient(135deg,${c},${dark});border:2.5px solid #fff;${ring}color:#fff;display:flex;align-items:center;justify-content:center;font:800 ${label.length > 2 ? 12 : 15}px/1 Inter,system-ui,sans-serif;box-sizing:border-box;">${label}</div>`;
  }
  // Parts : départ à midi, sens horaire ; fins traits blancs entre les parts.
  let acc = 0;
  const stops: string[] = [];
  const seps: string[] = [];
  for (const s of slices) {
    const from = acc * 360; acc += s.share; const to = acc * 360;
    stops.push(`${ROLE_COLOR[s.role]} ${from.toFixed(2)}deg ${to.toFixed(2)}deg`);
    seps.push(`<span style="position:absolute;left:50%;top:50%;width:1.5px;height:50%;margin-left:-0.75px;background:#fff;transform-origin:top center;transform:rotate(${(from + 180).toFixed(2)}deg);"></span>`);
  }
  const badge = count > 99 ? 27 : count >= 10 ? 25 : 23;
  return `<div style="position:relative;width:${size}px;height:${size}px;border-radius:50%;background:conic-gradient(from 0deg,${stops.join(",")});border:2.5px solid #fff;${ring}box-sizing:border-box;overflow:hidden;">${seps.join("")}<span style="position:absolute;left:50%;top:50%;width:${badge}px;height:${badge}px;margin:-${badge / 2}px 0 0 -${badge / 2}px;border-radius:50%;background:#fff;color:${dark};display:flex;align-items:center;justify-content:center;font:800 ${label.length > 2 ? 10 : 12}px/1 Inter,system-ui,sans-serif;">${label}</span></div>`;
}

/** Rôle le plus représenté d'un groupe (couleur du rond de groupe). */
export function dominantRole(roles: (string | undefined | null)[]): RoleKey {
  const n: Record<RoleKey, number> = { owner: 0, sitter: 0, walker: 0 };
  for (const r of roles) n[roleKey(r)] += 1;
  return (Object.keys(n) as RoleKey[]).sort((x, y) => n[y] - n[x])[0];
}

/** Lieu : GOUTTE entièrement à la couleur du type, icône blanche (30). */
export function placePinHtml(category: string, size = 30): string {
  const color = PLACE_COLOR[category] || PLACE_COLOR.other;
  const glyph = PLACE_GLYPH[category] || PLACE_GLYPH.other;
  const h = Math.round(size * 1.3);
  return `<div style="position:relative;width:${size}px;height:${h}px;filter:drop-shadow(0 2px 3px rgba(106,29,4,.35));"><svg viewBox="0 0 30 39" width="${size}" height="${h}" aria-hidden="true"><path d="M15 1C7.3 1 1.5 6.8 1.5 14.2c0 9.6 11.2 21.6 12.6 23.1.5.5 1.3.5 1.8 0 1.4-1.5 12.6-13.5 12.6-23.1C28.5 6.8 22.7 1 15 1z" fill="${color}" stroke="#fff" stroke-width="1.6"/><g transform="translate(6.5 5.5) scale(0.7)" fill="#fff">${glyph}</g></svg></div>`;
}

/** Groupe de lieux : CARRÉ arrondi blanc + nombre, bord/nombre du type dominant (36). */
export function placeClusterHtml(count: number, category?: string | null, dark = false): string {
  const color = category ? PLACE_COLOR[category] || PLACE_COLOR.other : PLACE_COLOR.other;
  const label = count > 99 ? "99+" : String(count);
  // 27/10 (parité app 625, paintPlaceCluster625) — plus de carré blanc : rond « Anneau » 48 px comme les
  // groupes de membres, liseré blanc, anneau PLEIN de 7 px à la couleur du type de lieu dominant, nombre 15,5.
  const bg = dark ? "#250903" : "#fff";
  const ink = dark ? "#FFEDE0" : "#210702";
  return `<div data-place-cluster-2710="" style="position:relative;width:48px;height:48px;">`
    + `<div style="position:absolute;inset:0;border-radius:50%;background:${bg};box-shadow:0 0 0 2.5px #fff,0 0 0 3.5px rgba(106,29,4,.18),0 3px 3px rgba(106,29,4,.25);">`
    + `<svg viewBox="0 0 48 48" width="48" height="48" aria-hidden="true" style="position:absolute;inset:0;display:block;"><circle cx="24" cy="24" r="19" stroke="${color}" stroke-width="7" fill="none"/></svg>`
    + `<span style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font:800 ${label.length > 2 ? 13 : 15.5}px/1 Poppins,Inter,system-ui,sans-serif;letter-spacing:-.04em;color:${ink};">${label}</span>`
    + `</div></div>`;
}

/**
 * PawSpot (590, §6 — « plus visibles ») : GOUTTE 40 px (coin bas pointu,
 * tournée de −45°), patte au centre, halo or autour.
 *   PawSpot : fond noir #41180B → #210702, patte or, contour or 2,5 px.
 *   PawSpot doré (validé) : fond or #FFD58A → #F89E11 → #BF6E00, patte
 *   noire, contour blanc, éclat.
 * Taille constante à l'écran ; au zoom rue, étiquette noire liseré or.
 */
export function spotPinHtml(type: string, golden: boolean, opts: { size?: number; label?: string | null } = {}): string {
  void type;
  const size = opts.size ?? 40;
  const k = size / 40;
  const px = (n: number) => `${Math.round(n * k * 10) / 10}px`;
  // 18/12/2026 (667, paintPawSpotDrop de l'app) — goutte ORANGE au liseré blanc, patte AU TRAIT blanche ; doré :
  // goutte or, patte brune pleine, halo or et éclat. Même forme, même pointe, même ancre qu'avant.
  const bg = golden ? "linear-gradient(125deg,#FFDFA4,#FFCA53 50%,#F2A21C)" : "linear-gradient(125deg,#FD6D1C,#F05712)";
  const rim = "#FFFFFF";
  const paw = golden ? "#532309" : "#FFFFFF";
  const halo = golden ? `0 0 0 ${px(6)} rgba(255,174,36,.30),0 ${px(3)} ${px(7)} rgba(72,33,23,.32)` : `0 ${px(3)} ${px(7)} rgba(72,33,23,.32)`;
  const sparkle = golden
    ? `<svg viewBox="0 0 24 24" width="${px(15)}" height="${px(15)}" style="position:absolute;top:-${px(4)};right:-${px(5)};" aria-hidden="true"><path d="M12 1.5l2.2 7.3 7.3 2.2-7.3 2.2-2.2 7.3-2.2-7.3L2.5 11l7.3-2.2z" fill="#fff" stroke="#210702" stroke-width="1.2" stroke-linejoin="round"/></svg>`
    : "";
  const label = opts.label
    ? `<span style="position:absolute;top:${px(52)};left:50%;transform:translateX(-50%);max-width:150px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;background:#FFFAF1;color:#2B1712;border-radius:9px;padding:2px 7px;box-shadow:0 2px 5px rgba(33,7,2,.22);font:700 10px/1.25 ${POPPINS};">${escapeHtml(opts.label)}</span>`
    : "";
  return `<div style="position:relative;width:${px(40)};height:${px(50)};">`
    + `<div style="position:absolute;left:0;top:0;width:${px(40)};height:${px(40)};border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:${bg};border:${px(2.5)} solid ${rim};box-shadow:${halo};box-sizing:border-box;"></div>`
    + `<svg viewBox="0 0 24 24" width="${px(21)}" height="${px(21)}" style="position:absolute;left:${px(9.5)};top:${px(9.5)};" fill="${golden ? paw : "none"}" stroke="${paw}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 4a2 2 0 1 0 4 0a2 2 0 1 0 -4 0ZM16 8a2 2 0 1 0 4 0a2 2 0 1 0 -4 0ZM18 16a2 2 0 1 0 4 0a2 2 0 1 0 -4 0ZM9 10a5 5 0 0 1 5 5v3.5a3.5 3.5 0 0 1-6.84 1.045Q6.52 17.48 4.46 16.84A3.5 3.5 0 0 1 5.5 10Z"/></svg>`
    + `${sparkle}${label}</div>`;
}
/** Point d'ancrage (pointe de la goutte) d'une épingle PawSpot de `size` px. */
export function spotPinAnchor(size = 40): [number, number] {
  return [size / 2, Math.round(size * 1.2)];
}
const ROLE_GLYPH_PATH_PAW =
  '<ellipse cx="12" cy="15.6" rx="4.6" ry="3.7"/><ellipse cx="5.3" cy="10.9" rx="2" ry="2.6"/><ellipse cx="9.4" cy="7.4" rx="2" ry="2.7"/><ellipse cx="14.6" cy="7.4" rx="2" ry="2.7"/><ellipse cx="18.7" cy="10.9" rx="2" ry="2.6"/>';

/** Groupe de PawSpots : carré NOIR, nombre en OR (36). */
export function spotClusterHtml(count: number): string {
  const label = count > 99 ? "99+" : String(count);
  // 667 — groupe de PawSpots : carré ORANGE, chiffre blanc, liseré blanc (app : paintSquareCluster).
  return `<div style="width:36px;height:36px;border-radius:10px;background:#D94E10;border:2px solid #FFFFFF;color:#FFFFFF;display:flex;align-items:center;justify-content:center;font:800 ${label.length > 2 ? 11 : 13}px/1 Inter,system-ui,sans-serif;box-shadow:0 2px 6px rgba(106,29,4,.4);">${label}</div>`;
}

/** Signalement : triangle rouge (inchangé), « ! » blanc. */
export function reportPinHtml(size = 30): string {
  return `<div style="width:${size}px;height:${size}px;filter:drop-shadow(0 2px 3px rgba(106,29,4,.35));"><svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true"><path d="M12 2.5 22.8 21H1.2z" fill="${REPORT_RED}" stroke="#fff" stroke-width="1.5" stroke-linejoin="round"/><path d="M10.9 9h2.2v6h-2.2zM10.9 16.5h2.2v2.2h-2.2z" fill="#fff"/></svg></div>`;
}

/**
 * Demande d'un propriétaire (590, §1) : BULLE en dégradé orange du service
 * (#FFBB46 → #E53715), contour blanc, pointe foncée, icône maison (garde) ou
 * marcheur (promenade) + budget. Le propriétaire ne voit que les siennes,
 * sans budget, avec « Ma demande ».
 */
export function requestBubbleHtml(o: { priceLabel?: string | null; service: "sitting" | "walk"; boosted?: boolean; mine?: boolean; mineLabel?: string; dark?: boolean }): string {
  // 18/12/2026 (667, pack « trois rôles » de l'app, paintRequestBubble) — disque orange #FD6D1C → #E53715 au liseré
  // blanc 2,5, maison ou empreintes AU TRAIT ; avec un budget, la même forme s'allonge (rayon 13) ; pointe blanche.
  // « Ma demande » : pastille CRÈME, encre brune (brune, encre claire la nuit).
  const icon = `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="display:block;flex:none;"><path d="${o.service === "walk" ? "M4 16v-2.38C4 11.5 2.97 10.5 3 8c.03-2.72 1.49-6 4.5-6C9.37 2 10 3.8 10 5.5c0 3.11-2 5.66-2 8.68V16a2 2 0 1 1-4 0ZM20 20v-2.38c0-2.12 1.03-3.12 1-5.62-.03-2.72-1.49-6-4.5-6C14.63 6 14 7.8 14 9.5c0 3.11 2 5.66 2 8.68V20a2 2 0 1 0 4 0ZM16 17h4M4 13h4" : "M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"}"/></svg>`;
  const glow = o.boosted ? boostGlowStyle(true) : "box-shadow:0 0 0 2.5px #fff,0 6px 12px -4px rgba(33,7,2,.5);";
  const mine = o.mine ? `<span style="position:absolute;top:-19px;left:50%;transform:translateX(-50%);background:${o.dark ? "#38241F" : "#FFFAF1"};color:${o.dark ? "#FFF7F0" : "#2B1712"};border-radius:999px;padding:0 7px;font:700 10px/1.6 ${POPPINS};white-space:nowrap;box-shadow:0 2px 5px rgba(33,7,2,.22);">${escapeHtml(o.mineLabel || "Ma demande")}</span>` : "";
  return `<div style="position:relative;width:100%;display:flex;flex-direction:column;align-items:center;">${mine}<div style="position:relative;height:26px;min-width:26px;box-sizing:border-box;background:linear-gradient(160deg,#FD6D1C,#E53715);color:#fff;border-radius:13px;padding:0 ${o.priceLabel ? 9 : 5}px;display:inline-flex;align-items:center;justify-content:center;gap:4px;font:700 12px/1 ${POPPINS};white-space:nowrap;${glow}">${icon}${o.priceLabel ? `<span>${escapeHtml(o.priceLabel)}</span>` : ""}</div><svg viewBox="0 0 13 8" width="13" height="8" style="display:block;margin-top:1px;" aria-hidden="true"><path d="M0 0h13L6.5 8z" fill="#fff"/></svg>${o.boosted ? rocketBadge(16) : ""}</div>`;
}

/** 1617 — demande d'un propriétaire sur la carte PUBLIQUE : bulle orange translucide, pastille du service et mots
 *  (14/12 : sortie telle quelle de PublicPawMap pour que l'aide « ? » montre le même dessin). */
const MS_WALK_1617 = "M13.5 5.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM9.8 8.9 7 23h2.1l1.8-8 2.1 2v6h2v-7.5l-2.1-2 .6-3c1.3 1.5 3.2 2.5 5.5 2.5v-2c-1.9 0-3.5-1-4.3-2.4l-1-1.6c-.4-.6-1-1-1.7-1-.3 0-.5.1-.8.1L6 8.3V13h2V9.6l1.8-.7z";
const MS_HOME_1617 = "M12 3 2 12h3v8h5v-6h4v6h5v-8h3L12 3z";
export function publicRequestBubbleHtml(service: "sitting" | "walk", text: string): string {
  const icon = `<svg viewBox="0 0 24 24" width="13" height="13" fill="#fff" aria-hidden="true"><path d="${service === "walk" ? MS_WALK_1617 : MS_HOME_1617}"/></svg>`;
  return `<div style="position:relative;display:flex;flex-direction:column;align-items:center;">
    <div style="height:26px;background:rgba(229,55,21,.82);color:#fff;border-radius:9px;padding:0 9px;display:inline-flex;align-items:center;gap:5px;font:700 11.5px/1 Poppins,Inter,system-ui,sans-serif;white-space:nowrap;box-shadow:0 0 0 2px #fff,0 6px 12px -4px rgba(106,29,4,.5);backdrop-filter:blur(2px);">${icon}<span>${text.replace(/</g, "&lt;")}</span></div>
    <svg viewBox="0 0 12 7" width="12" height="7" style="display:block;margin-top:1px;" aria-hidden="true"><path d="M0 0h12L6 7z" fill="rgba(229,55,21,.82)"/></svg>
  </div>`;
}

/**
 * Ordre d'empilement (25/09, PawMap 584) : les PERSONNES passent toujours
 * au-dessus des lieux. Leaflet empile par `y écran + zIndexOffset` : des
 * écarts de 1 000 dominent la hauteur de la carte.
 */
export const PIN_Z = {
  place: 0,
  placeSelected: 1500,
  report: 1000,
  request: 2000,
  // 590 (§6) — les PawSpots passent au-dessus des lieux, signalements et
  // demandes (les personnes restent devant, comme dans l'app).
  spot: 4000,
  spotGolden: 4500,
  member: 5000,
  memberBoosted: 6000,
  friend: 7000,
  friendFollowed: 8000,
  me: 9000,
} as const;

/** Feuille de style partagée par les cartes (lueur PawBoost qui respire). */
export const PAWMAP_KEYFRAMES = `
@keyframes hps-plush-float { 0%,100% { transform:translateY(0); } 50% { transform:translateY(-4px); } }
@media (prefers-reduced-motion: reduce) { [data-plush] { animation:none !important; } }
@keyframes hps-breathe { 0%,100% { box-shadow:0 0 0 3px #fff,0 0 0 8px #1C53D4,0 0 24px 9px rgba(28,83,212,.8),0 2px 6px rgba(106,29,4,.35); } 50% { box-shadow:0 0 0 3px #fff,0 0 0 10px #1C53D4,0 0 44px 18px rgba(28,83,212,.95),0 2px 6px rgba(106,29,4,.35); } }
@keyframes hps-follow { 0%,100% { box-shadow:0 0 0 3px #fff,0 0 0 8px #FC4076,0 0 20px 8px rgba(251,64,118,.7); } 50% { box-shadow:0 0 0 3px #fff,0 0 0 10px #FC4076,0 0 40px 16px rgba(251,64,118,.9); } }
@keyframes hps-pulse { 0% { transform:scale(1); opacity:.65; } 70% { transform:scale(2.1); opacity:0; } 100% { transform:scale(2.1); opacity:0; } }
@media (prefers-reduced-motion: reduce) { .leaflet-marker-icon * { animation: none !important; } }
.leaflet-container { font-family: Inter, system-ui, sans-serif; }
@keyframes hps-walk { to { stroke-dashoffset: -40; } }
.hps-walk-trail { animation: hps-walk 1.6s linear infinite; }
@keyframes hps-focus-in { from { opacity: 0; transform: translateY(-8px) scale(.97); } to { opacity: 1; transform: none; } }
@media (prefers-reduced-motion: reduce) { .hps-walk-trail { animation: none; } }
.hps-dark-tiles { filter: invert(1) hue-rotate(180deg) brightness(0.92) contrast(0.9) sepia(0.45) saturate(1.4); }
.leaflet-popup-content-wrapper { border-radius: 22px; box-shadow: 0 3px 12px rgba(115,67,36,.16), 0 10px 30px -10px rgba(106,29,4,.35); }
.leaflet-container { background: #F5E9DA; }
.leaflet-popup-content { margin: 12px 14px; }
.leaflet-popup-content a[class*="text-white"] { color: #fff !important; }
`;

export function formatPrice(amount?: number | null, currency?: string | null): string | null {
  if (!amount || amount <= 0) return null;
  const sym: Record<string, string> = { EUR: "€", USD: "$", GBP: "£", CHF: "CHF", KRW: "₩", JPY: "¥", PLN: "zł" };
  const s = sym[(currency || "EUR").toUpperCase()] ?? "€";
  const n = Math.round(amount);
  return s === "$" || s === "£" ? `${s}${n}` : `${n} ${s}`;
}
