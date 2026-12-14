"use client";

// 14/12/2026 (LEO, ordre de Daniel : « mettre à jour la page Comprendre la map ») — les boutons de la
// carte du site, sortis TELS QUELS de app/(site)/map/page.tsx pour que l'aide « ? »
// (PawMapLegendModal) montre les MÊMES composants que la carte, pas des copies qui vieillissent.
// Rien n'a changé dans leur dessin ni dans leur comportement.
import { JEWEL_ROLE, MENU_PALETTE, PawSymbol, ROLE_SOLID_UI } from "@/components/PawJewel";
import { ROLE_2610, type Role2610 } from "@/lib/pawmap2610";
import { ROLE_COLOR, roleKey } from "@/lib/pawmapLegend";

/** 26/10 (2610) — bouton du haut à droite : disque 38 px plein à la couleur du rôle actif, zone
 *  cliquable 45 × 44 px (le disque + l'écart de 7 px de la maquette). */
export function TopBtn2610({ role, icon, label, onClick, children }: { role: Role2610; icon: string; label: string; onClick: () => void; children?: React.ReactNode }) {
  const c = ROLE_2610[role];
  // 26/10 (Daniel) — propriétaire : EXACTEMENT l'orange du menu (même jeton MENU_PALETTE que la
  // barre du site et kPawTabBarPalettes de l'app : #CF3A0B → #A82E06). Gardien / promeneur : maquette.
  const bg = role === "owner" ? `linear-gradient(180deg, ${MENU_PALETTE.owner.top}, ${MENU_PALETTE.owner.bottom})` : c.color;
  const glow = role === "owner" ? MENU_PALETTE.owner.shadow : c.glow;
  return (
    <button type="button" onClick={onClick} aria-label={label} title={label} className="hps2610-btn grid h-[44px] w-[45px] shrink-0 place-items-center">
      <span data-top-btn-2610={role} className="grid h-[38px] w-[38px] place-items-center rounded-full transition-transform duration-150" style={{ background: bg, boxShadow: `0 3px 8px -2px ${glow}, 0 0 0 1.5px #fff, 0 0 0 2.5px rgba(106,29,4,.12)` }}>
        {children ?? (
          <span aria-hidden="true" className="material-symbols-rounded select-none" style={{ fontFamily: "'Material Symbols Rounded'", fontSize: 19, width: 19, height: 19, lineHeight: 1, overflow: "hidden", display: "inline-block", color: "#fff", fontStyle: "normal", whiteSpace: "nowrap", fontVariationSettings: "'FILL' 1, 'wght' 500", WebkitFontSmoothing: "antialiased" }}>{icon}</span>
        )}
      </span>
    </button>
  );
}

/** « 12 s », « 4 min », « 3 h », « 2 j » dans la langue choisie. */
export function formatAgo(ms: number, t: (k: string) => string): string {
  const s = Math.max(0, Math.round(ms / 1000));
  if (s < 60) return t("ago_s").replace("{n}", String(s));
  const m = Math.round(s / 60);
  if (m < 60) return t("ago_min").replace("{n}", String(m));
  const h = Math.round(m / 60);
  if (h < 48) return t("ago_h").replace("{n}", String(h));
  return t("ago_d").replace("{n}", String(Math.round(h / 24)));
}

/**
 * Drapeau Balade (PawWalkBadge de l'app 601) : badge vert compact posé juste
 * au-dessus du bouton Balade, SEULEMENT pendant la balade — durée, puis
 * l'œil et le nombre de personnes qui me suivent. Phrase entière en
 * info-bulle et pour le lecteur d'écran.
 */
export function WalkBadge({ startedAt, followers, nowTs, t }: { startedAt: number | null; followers: number; nowTs: number; t: (k: string) => string }) {
  const min = startedAt ? Math.max(0, Math.floor((nowTs - startedAt) / 60000)) : null;
  const minTxt = min === null ? null : t("p601_pawmap601_walk_min").replace("{n}", String(min));
  const sentence = min === null
    ? t("p601_live589_pill_elsewhere")
    : [t("p601_pawmap590_on_walk"), minTxt, followers > 0 ? t("p601_pawmap590_followers").replace("{n}", String(followers)) : null].filter(Boolean).join(" · ");
  return (
    <span
      role="status"
      aria-label={sentence}
      title={sentence}
      data-walk-badge=""
      className="mb-[3px] flex w-[44px] flex-col items-center rounded-[12px] px-[3px] py-1 text-white"
      style={{ background: "linear-gradient(170deg,#6ADA99 -20%,#078039 45%,#06552A 100%)", border: "1.4px solid #FFFFFF", boxShadow: "0 3px 8px rgba(7,119,55,0.35)", fontFamily: "Poppins, Inter, system-ui, sans-serif" }}
    >
      {minTxt === null ? (
        <PawSymbol name="smartphone" size={14} color="#FFFFFF" />
      ) : (
        <span className="whitespace-nowrap text-[10.5px] font-extrabold leading-[1.05]">{minTxt}</span>
      )}
      {followers > 0 && minTxt !== null && (
        <span className="mt-0.5 inline-flex items-center gap-0.5 text-[9.5px] font-bold leading-[1.05]">
          <PawSymbol name="visibility" size={11} color="#FFFFFF" />{followers > 99 ? "99+" : followers}
        </span>
      )}
    </span>
  );
}

/** PawRailEditButton de l'app : petite pilule 38 × 28, flèches + crayon orange. */
export function BarEditBtn({ dark, label, onClick }: { dark: boolean; label: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-label={label} title={label} data-bar-edit="" className="hps-jewel grid h-11 w-11 shrink-0 place-items-center">
      <span
        className="hps-jewel-disc inline-flex h-[28px] w-[38px] items-center justify-center gap-px rounded-full"
        style={{ background: dark ? "linear-gradient(135deg,#210702,#210702)" : "linear-gradient(180deg,#FFFFFF,#FFEDE0)", border: "1.5px solid #E22F2F", boxShadow: "0 3px 8px rgba(226,47,47,0.28)", color: dark ? "#FFC5A1" : "#E22F2F" }}
      >
        <PawSymbol name="swap_vert" size={17} />
        <PawSymbol name="edit" size={12} />
      </span>
    </button>
  );
}

/**
 * 25/09 (587, point 3) — languette de repli d'une barre : petite flèche en
 * verre teinté au bord INTÉRIEUR de la barre (elle suit la barre quand elle
 * glisse et reste seule visible au bord de l'écran). Zone tactile 44 × 48.
 */
export function BarTab({ side, collapsed, label, onClick, menu, className = "" }: { side: "left" | "right"; collapsed: boolean; dark: boolean; label: string; onClick: () => void; color: string; menu: { top: string; bottom: string; shadow: string }; className?: string }) {
  // Barre gauche : « < » la range, « > » la ramène ; barre droite : l'inverse.
  // 29/09 (LEO) — même languette que l'app (598, `PawBarCollapseTab`) : fond
  // de verre teinté du rôle (mélange PLEIN, jamais gris), contour + chevron
  // dans l'orange du MENU (#CF3A0B ; éclairci en nuit). Rangée, elle se colle
  // au bord de l'écran, arrondie du seul côté intérieur (24 × 44).
  const pointLeft = side === "left" ? !collapsed : collapsed;
  // 02/10 (607, Daniel) — intérieur PLEIN à la couleur du menu du rôle
  // (kPawTabBarPalettes), contour blanc, flèche blanche ; clair et sombre.
  const ink = "#FFFFFF";
  const glass = `linear-gradient(180deg, ${menu.top}, ${menu.bottom})`;
  const radius = collapsed ? (side === "left" ? "0 14px 14px 0" : "14px 0 0 14px") : "14px";
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      aria-expanded={!collapsed}
      data-bar-tab={side}
      data-map-overlay=""
      className={`absolute bottom-1 z-[70] grid h-12 w-11 ${side === "left" ? "left-full justify-items-start" : "right-full justify-items-end"} ${collapsed ? "" : side === "left" ? "pl-1" : "pr-1"} items-center ${className}`}
    >
      <span
        className={`grid place-items-center transition-transform duration-200 hover:scale-[1.06] active:scale-95 ${collapsed ? "h-11 w-6" : "h-[46px] w-6"}`}
        style={{ background: glass, borderRadius: radius, border: `1.6px solid ${ink}`, boxShadow: `0 3px 10px ${menu.shadow}` }}
      >
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke={ink} strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d={pointLeft ? "M14 7l-5 5 5 5" : "M10 7l5 5-5 5"} />
        </svg>
      </span>
    </button>
  );
}

/**
 * 590 (§3.3) — bouton OUTIL de la barre droite : rond 38 px (zone 44), fond
 * teinté doux PLEIN (jamais une opacité posée sur du blanc = gris), liseré
 * intérieur, reflet ; actif = teinte plus forte + liseré de sa couleur.
 */
export function CapsuleBtn({ dark, label, onClick, pressed, color, badge, children }: { dark: boolean; label: string; onClick: () => void; pressed?: boolean; color: string; badge?: React.ReactNode; children: React.ReactNode }) {
  const base = dark ? "#280B04" : "#FFFFFF";
  const bg = mixHex(color, base, pressed ? (dark ? 0.34 : 0.2) : (dark ? 0.18 : 0.11));
  return (
    <button type="button" onClick={onClick} aria-label={label} title={label} aria-pressed={pressed} className="hps-jewel relative grid h-11 w-11 shrink-0 place-items-center">
      <span
        className="hps-jewel-disc relative grid h-[38px] w-[38px] place-items-center rounded-full"
        style={{
          background: bg,
          color: dark ? mixHex(color, "#FFFFFF", 0.55) : color,
          boxShadow: `inset 0 0 0 ${pressed ? 1.5 : 1}px ${pressed ? color : mixHex(color, base, 0.28)}`,
        }}
      >
        {children}
        {badge ? <span className="absolute -right-0.5 -top-0.5">{badge}</span> : null}
      </span>
    </button>
  );
}

/** Mélange PLEIN de deux couleurs (#RRGGBB) : `a` = part de la couleur. */
export function mixHex(c: string, base: string, a: number): string {
  const p = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const x = p(c);
  const y = p(base);
  return `#${x.map((v, i) => Math.round(v * a + y[i] * (1 - a)).toString(16).padStart(2, "0")).join("")}`;
}

/** « Ce que je veux voir » (Options) : une famille = un texte, un fond. Lu par la carte ET par l'aide. */
export const SEE_FAMILIES_1412 = {
  friends: { label: "m586_see_friends", fg: "#FFFFFF", bg: "#E02F68" },
  owner: { label: "m586_see_owners", fg: "#FFFFFF", bg: ROLE_COLOR.owner },
  sitter: { label: "m586_see_sitters", fg: "#FFFFFF", bg: ROLE_COLOR.sitter },
  walker: { label: "m586_see_walkers", fg: "#FFFFFF", bg: ROLE_COLOR.walker },
  places: { label: "m586_see_places", fg: "#FFFFFF", bg: "#123B9C" },
  spots: { label: "m586_see_spots", fg: "#FFB437", bg: "#210702" },
  reports: { label: "m586_see_reports", fg: "#FFFFFF", bg: "#E22F2F" },
  requests: { label: "m586_see_requests", fg: "#FFFFFF", bg: ROLE_COLOR.owner },
} as const;

/** Contenu de la pastille « tu suis cet ami » (bas de la carte) : photo, prénom, état. */
export function FollowPillBody1412({ name, avatar, role, lost, status }: { name: string; avatar?: string | null; role: string; lost: boolean; status: string }) {
  return (
    <>
      <span className="relative h-9 w-9 shrink-0 overflow-hidden rounded-full" style={{ border: "2.5px solid #FD729A", background: ROLE_COLOR[roleKey(role)] }}>
        {avatar ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={avatar} alt="" className="h-full w-full object-cover" />
        ) : (
          <span className="grid h-full w-full place-items-center text-[13px] font-bold text-white">{(name || "?").charAt(0).toUpperCase()}</span>
        )}
      </span>
      {/* 613 (BOB) — à 375 px la pilule n'affichait que l'initiale (« j ● en direct ») : sur
          téléphone le nom passe sur sa propre ligne, l'état en dessous ; le nom garde au moins
          ~10 caractères et n'est tronqué que s'il est vraiment long. 14/12 : `min(10ch,100%)` comptait pour 0 dans
          le calcul de la largeur de la pilule → au-dessus de 420 px l'état dépassait du cadre. */}
      <span data-follow-pill-text="" className="flex min-w-0 items-center gap-2 max-[420px]:flex-col max-[420px]:items-start max-[420px]:gap-0 max-[420px]:leading-tight">
        <span data-follow-pill-name="" className="min-w-[10ch] max-w-full truncate">{name}</span>
        <span className="inline-flex shrink-0 items-center gap-1 max-[420px]:text-[11px]" style={{ color: lost ? "#C63809" : "#E13069" }}>
          <span className={`inline-block h-2 w-2 rounded-full ${lost ? "" : "animate-pulse"}`} style={{ background: lost ? "#E63815" : "#FC4076" }} />
          {status}
        </span>
      </span>
    </>
  );
}

/** Dessin du bouton principal de la barre de droite : « Publier » (propriétaire) ou « Demandes ». */
export function MainMapBtnBody1412({ role, dark, label }: { role: Role2610; dark: boolean; label: string }) {
  return role === "owner" ? (
    <>
        <span className="grid h-11 w-11 place-items-center">
          <span className="hps-jewel-disc relative grid h-10 w-10 place-items-center rounded-full" style={{ background: "linear-gradient(135deg,#F5551A,#E53715)", boxShadow: "inset 0 0 0 1.5px rgba(255,255,255,.3), 0 0 0 1px rgba(33,7,2,.12), 0 6px 12px -5px #CF3A0BCC" }}>
            <span className="relative grid place-items-center"><PawSymbol name="campaign" size={21} gradient /></span>
            <span aria-hidden="true" className="absolute -right-1 -top-1 grid h-[17px] w-[17px] place-items-center rounded-full bg-white" style={{ boxShadow: "inset 0 0 0 1.4px #E22F2F, 0 2px 5px -1px rgba(156,43,5,0.45)" }}>
              <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="#E22F2F" strokeWidth="3.4" strokeLinecap="round" aria-hidden="true"><path d="M12 5.5v13M5.5 12h13" /></svg>
            </span>
          </span>
        </span>
        <span className="whitespace-nowrap px-0.5 text-[9.5px] font-bold leading-none" style={{ color: dark ? "#FFC5A1" : ROLE_SOLID_UI.owner, fontFamily: "Poppins, Inter, system-ui, sans-serif" }}>{label}</span>
    </>
  ) : (
    <>
        <span className="grid h-11 w-11 place-items-center">
          <span className="hps-jewel-disc relative grid h-10 w-10 place-items-center rounded-full" style={{ background: `linear-gradient(135deg,${JEWEL_ROLE[role][0]},${JEWEL_ROLE[role][1]})`, boxShadow: `inset 0 0 0 1.5px rgba(255,255,255,.3), 0 0 0 1px rgba(33,7,2,.12), 0 6px 12px -5px ${JEWEL_ROLE[role][1]}CC` }}>
            <span className="relative grid place-items-center"><PawSymbol name="assignment" size={21} gradient /></span>
          </span>
        </span>
        <span className="whitespace-nowrap font-bold leading-none tracking-[-0.02em]" style={{ fontSize: label.length > 9 ? 8 : 9.5, color: dark ? (role === "walker" ? "#9DE9BD" : "#C7D8FF") : ROLE_SOLID_UI[role], fontFamily: "Poppins, Inter, system-ui, sans-serif" }}>{label}</span>
    </>
  );
}
