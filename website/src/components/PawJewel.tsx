"use client";

// 26/09/2026 — PawMap 590 (site) : les boutons « BIJOU » de l'app
// (frontend/lib/views/map/widgets/pawmap_jewel.dart), handoff design §3.1 :
//   · rond, dégradé 170° en TROIS tons (clair −20 %, moyen 40 %, foncé 100 %) ;
//   · liseré intérieur blanc 1,5 px à 30 %, ombre intérieure en bas, filet
//     sombre 1 px, halo coloré sous le bouton ;
//   · reflet en haut (45 % de la hauteur) ;
//   · icône Material Symbols Rounded PLEINE (FILL 1, wght 600, GRAD 200,
//     opsz 48), blanche, dégradé vertical 100 % → 72 % + légère ombre.
// Survol : monte de 1 px et grossit de 5 % ; appui : 94 % ; 150 ms.
// Zone cliquable ≥ 44 px même quand le disque fait 38 px.

import { useEffect } from "react";

export type JewelPalette = readonly [string, string, string];

/** §3.2 — code couleur des boutons (identique à l'app). */
export const JEWEL = {
  chat: ["#4B82FF", "#2B6AFD", "#215DEB"],
  photo: ["#FFB83F", "#F59A0E", "#D77F00"],
  spots: ["#FFC04F", "#F6A21A", "#C67300"],
  tag: ["#2B6AFD", "#1B50CC", "#143FA6"],
  feed: ["#3D1609", "#210702", "#210702"],
  report: ["#F04A3A", "#E63131", "#C22323"],
  friends: ["#FD6A94", "#FC4076", "#E02F68"],
  route: ["#12BF5C", "#09A647", "#078A3C"],
  around: ["#FD6A94", "#FC4076", "#E02F68"],
  /** Les 4 boutons du haut à droite : rouges pour les 3 rôles. */
  header: ["#F5551A", "#E53715", "#CF3A0B"],
} as const satisfies Record<string, JewelPalette>;

/** §9 — couleurs des rôles (viseur, flèches, bouton principal). */
export const JEWEL_ROLE: Record<"owner" | "sitter" | "walker", JewelPalette> = {
  owner: ["#F5551A", "#E53715", "#CF3A0B"],
  sitter: ["#4B82FF", "#2B6AFD", "#215DEB"],
  walker: ["#12BF5C", "#09A647", "#078A3C"],
};
/**
 * 02/10 (607, Daniel) — couleur du MENU de chaque rôle = `kPawTabBarPalettes`
 * de l'app (haut → bas de la pilule) : 4 boutons du haut à droite de /map et
 * languettes des barres, icône / flèche blanches, contour blanc.
 */
export const MENU_PALETTE: Record<"owner" | "sitter" | "walker", { top: string; bottom: string; shadow: string }> = {
  owner: { top: "#F5551A", bottom: "#E53715", shadow: "rgba(229,55,21,.4)" },
  sitter: { top: "#2B6AFD", bottom: "#215DEB", shadow: "rgba(41,103,249,.4)" },
  walker: { top: "#0A9A45", bottom: "#078A3C", shadow: "rgba(8,172,75,.4)" },
};
export const JEWEL_MENU: Record<"owner" | "sitter" | "walker", JewelPalette> = {
  owner: [MENU_PALETTE.owner.top, MENU_PALETTE.owner.top, MENU_PALETTE.owner.bottom],
  sitter: [MENU_PALETTE.sitter.top, MENU_PALETTE.sitter.top, MENU_PALETTE.sitter.bottom],
  walker: [MENU_PALETTE.walker.top, MENU_PALETTE.walker.top, MENU_PALETTE.walker.bottom],
};
/** 02/10 (607) — bouton PawPoints de la barre de gauche : or / ambre. */
export const JEWEL_PAWPOINTS: JewelPalette = ["#FFC96A", "#E28800", "#9C5500"];
/** §9 — couleur « solide » du rôle (libellés, chevrons). */
export const ROLE_SOLID_UI: Record<"owner" | "sitter" | "walker", string> = { owner: "#E53715", sitter: "#2B6AFD", walker: "#078A3C" };

export const jewelGradient = (p: JewelPalette) => `linear-gradient(135deg, ${p[0]}, ${p[1]})`;

// Une seule feuille : les icônes utilisées par la carte (sous-ensemble, léger)
// + Poppins (textes de la carte, comme l'app). `display=block` : jamais le
// nom de l'icône écrit en toutes lettres pendant le chargement.
const ICON_NAMES = [
  "add", "add_location_alt", "assignment", "award_star", "campaign", "close", "explore_nearby", "forum", "group", "groups",
  "map", "my_location", "photo_camera", "public", "question_mark", "refresh", "remove", "route", "search", "settings", "tour", "warning",
  // 29/09 (parité 601) — bouton Balade, réglage des barres.
  "arrow_downward", "arrow_upward", "directions_walk", "edit", "swap_vert", "visibility", "smartphone", "push_pin",
  // 01/10 (607) — « tout le monde » éteint (membres masqués).
  "group_off",
].sort();
const FONT_URLS = [
  `https://fonts.googleapis.com/css2?family=Material+Symbols+Rounded:opsz,wght,FILL,GRAD@48,600,1,200&icon_names=${ICON_NAMES.join(",")}&display=block`,
  "https://fonts.googleapis.com/css2?family=Poppins:wght@500;600;700;800&display=swap",
  // 664 — chrono et étiquette du bouton Balade (design de Daniel).
  "https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@700;800&display=swap",
];

/** Charge les polices de la carte une fois (balises dans <head>). */
export function PawMapFonts() {
  useEffect(() => {
    try {
      for (const href of FONT_URLS) {
        if (document.querySelector(`link[data-hps-font="${href}"]`)) continue;
        const l = document.createElement("link");
        l.rel = "stylesheet";
        l.href = href;
        l.setAttribute("data-hps-font", href);
        document.head.appendChild(l);
      }
    } catch { /* hors navigateur */ }
  }, []);
  return null;
}

/** Icône Material Symbols Rounded pleine. */
export function PawSymbol({ name, size = 20, color, gradient = false }: { name: string; size?: number; color?: string; gradient?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className="material-symbols-rounded select-none"
      style={{
        fontFamily: "'Material Symbols Rounded'",
        fontSize: size,
        width: size,
        height: size,
        lineHeight: 1,
        overflow: "hidden",
        display: "inline-block",
        fontWeight: 600,
        fontStyle: "normal",
        letterSpacing: "normal",
        whiteSpace: "nowrap",
        direction: "ltr",
        fontVariationSettings: "'FILL' 1, 'wght' 600, 'GRAD' 200, 'opsz' 48",
        WebkitFontSmoothing: "antialiased",
        ...(gradient
          ? {
              color: "#FFFFFF",
            }
          : { color: color || "currentColor" }),
      }}
    >
      {name}
    </span>
  );
}

/** Bouton rond « bijou ». */
export function PawJewel({
  palette,
  icon,
  label,
  onClick,
  size = 38,
  tap = 44,
  iconSize,
  active = false,
  badge,
  children,
}: {
  palette: JewelPalette;
  icon?: string;
  label: string;
  onClick?: () => void;
  /** Diamètre du disque (38 barres, 40 en-tête). */
  size?: number;
  /** Zone cliquable (≥ 44 px). */
  tap?: number;
  iconSize?: number;
  active?: boolean;
  /** Pastille en haut à droite (point rouge, « + »…). */
  badge?: React.ReactNode;
  /** Contenu à la place de l'icône (sablier…). */
  children?: React.ReactNode;
}) {
  const glyph = iconSize ?? Math.round(size * 0.52);
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      aria-pressed={active || undefined}
      className="hps-jewel group relative grid shrink-0 place-items-center"
      style={{ width: tap, height: tap }}
    >
      <span
        className="hps-jewel-disc relative grid place-items-center rounded-full"
        style={{
          width: size,
          height: size,
          background: jewelGradient(palette),
          boxShadow: [
            `inset 0 0 0 ${active ? 2.2 : 1.5}px rgba(255,255,255,${active ? 0.85 : 0.3})`,
            "0 0 0 1px rgba(33,7,2,0.12)",
            `0 6px 12px -5px ${palette[1]}${active ? "" : "CC"}`,
          ].join(", "),
        }}
      >
        <span className="relative grid place-items-center">{children ?? (icon ? <PawSymbol name={icon} size={glyph} gradient /> : null)}</span>
        {badge ? <span className="absolute -right-1.5 -top-1.5">{badge}</span> : null}
      </span>
    </button>
  );
}

/** Pastille rouge 8 px (« Voir signaux »). */
export function JewelDot() {
  return <span className="block h-[9px] w-[9px] rounded-full" style={{ background: "#F75C1B", boxShadow: "0 0 0 1.5px #FFFFFF" }} />;
}

/**
 * Verre des barres (§3.3, `pawSiteGlass` de l'app) : clair = blanc → pêche,
 * sombre = encre chaude ; liseré 1 px, ombre chaude. Les deux barres sont
 * symétriques (même matière, même rayon 25).
 */
export function barGlass(dark: boolean): React.CSSProperties {
  return dark
    ? {
        background: "linear-gradient(180deg, rgba(45,14,5,0.92), rgba(33,7,2,0.90))",
        boxShadow: "inset 0 0 0 1px rgba(255,255,255,0.08), 0 14px 30px -14px rgba(33,7,2,0.7)",
        backdropFilter: "blur(14px)",
        WebkitBackdropFilter: "blur(14px)",
      }
    : {
        background: "linear-gradient(180deg, rgba(255,255,255,0.95), rgba(255,243,233,0.88))",
        boxShadow: "inset 0 0 0 1px rgba(148,41,5,0.08), 0 14px 30px -14px rgba(33,7,2,0.45)",
        backdropFilter: "blur(14px)",
        WebkitBackdropFilter: "blur(14px)",
      };
}

/** Feuille de style des bijoux (survol / appui, 150 ms). */
export const JEWEL_CSS = `.hps-jewel .hps-jewel-disc{transition:transform 150ms ease}.hps-jewel:hover .hps-jewel-disc{transform:translateY(-1px) scale(1.05)}.hps-jewel:active .hps-jewel-disc{transform:scale(.94)}.hps-jewel:focus-visible{outline:none}.hps-jewel:focus-visible .hps-jewel-disc{outline:2.5px solid #FFFFFF;outline-offset:2px}@media (prefers-reduced-motion: reduce){.hps-jewel .hps-jewel-disc{transition:none}}`;
