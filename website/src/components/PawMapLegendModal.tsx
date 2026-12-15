"use client";

// 14/12/2026 (LEO) — ordre de Daniel : « mettre à jour la page Comprendre la map, nouvelles icônes, couleurs, et
// mieux faite ». L'aide « ? » de la carte, refaite :
//   · l'essentiel d'abord : les gens, le direct, les boutons, les signalements, les lieux ; les bonus sont repliés ;
//   · AUCUN dessin recopié : épingles de lib/pawmap2610, lib/pawmapLegend et lib/alerts613, boutons de PawJewel,
//     PawMapControls1412 et WalkButton664, traîne de lib/trail612 — les mêmes modules que /map. Si la carte change,
//     l'aide change avec elle ;
//   · identité officielle (chiot repère, dégradé orange), phrases courtes (lib/i18n/help1412.ts, 9 langues) ;
//   · les noms des boutons sont ceux de la carte et de l'app.
// Chargée à la demande (PawMapLegendLazy) : ni ses dessins ni ses textes ne pèsent sur l'ouverture de la carte.

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useT } from "@/lib/i18n/LanguageProvider";
import { h1412, type HelpKey1412 } from "@/lib/i18n/help1412";
import { p1617 } from "@/lib/i18n/publier1617";
import Link from "@/components/SiteLink";
import { PAWMAP_2610_CSS, clusterHtml2610, priceBubbleHtml2610, profilePinHtml2610, type ProfilePin2610 } from "@/lib/pawmap2610";
import { FRIEND_PHOTO_PX_641, ME_PX_1111, PAWMAP_KEYFRAMES, photoPinHtml, placeClusterHtml, placePinHtml, publicRequestBubbleHtml, requestBubbleHtml, spotClusterHtml, spotPinHtml } from "@/lib/pawmapLegend";
import { alertPinHtml613, emojiDraws613, reportEmoji613 } from "@/lib/alerts613";
import { TRAIL_COLOR_612, TRAIL_WEIGHT_612, fadedTrail612, type TrailPoint } from "@/lib/trail612";
import { AppIcon, type AppIconName } from "@/components/AppIcon";
import { JEWEL, JEWEL_CSS, JEWEL_PAWPOINTS, JEWEL_ROLE, JewelDot, MENU_PALETTE, PawJewel, PawMapFonts, PawSymbol, ROLE_SOLID_UI } from "@/components/PawJewel";
import { BarEditBtn, BarTab, CapsuleBtn, FollowPillBody1412, MainMapBtnBody1412, SEE_FAMILIES_1412, TopBtn2610, WalkBadge } from "@/components/PawMapControls1412";
import { WALK_CSS_664, WalkButton664, WalkLabel664 } from "@/components/WalkButton664";
import { EyeIcon } from "@/components/MapVisibility";
import { RankPill611 } from "@/components/Rank611";
import { RANK_KEYS_611, RANK_MINS_611 } from "@/lib/ranks611";
import { pinDiscHtml } from "@/lib/pins1910";
import { monthPlushSrc1910 } from "@/lib/month1910";
import { useMonth1910 } from "@/components/Pins1910";

type Role = "owner" | "sitter" | "walker";

/** Portraits dessinés (aucune vraie personne) posés dans les ronds d'exemple. */
const KATHY = "/pawmap/aide_kathy.svg";
const PAUL = "/pawmap/aide_paul.svg";
/** profilePinHtml2610 n'accepte que des photos https : on lui en donne une, puis on met le portrait local. */
const STUB = "https://aide.invalid/portrait";
const pinWithPhoto = (o: ProfilePin2610, src: string) => profilePinHtml2610({ ...o, avatar: STUB }).replace(STUB, src);
const alertPin = (type: string, size: number, fresh = false) => alertPinHtml613(type, { size, fresh, emojiOk: emojiDraws613(reportEmoji613(type)) });

// ── Couleurs de l'aide : clair, et nuit quand la carte est en mode nuit. Toutes teintées (zéro gris). ──
const THEME = {
  light: { "--h-bg": "#FFF9F0", "--h-card": "#FFFFFF", "--h-soft": "#FFF0E2", "--h-line": "#FFD6BD", "--h-ink": "#210702", "--h-sub": "#5E2713", "--h-accent": "#CF3A0B", "--h-land": "#FFF1D6", "--h-park": "#D6F0BE", "--h-road": "#FFD795", "--h-water": "#C6DEFF" },
  dark: { "--h-bg": "#250A04", "--h-card": "#37140A", "--h-soft": "#42190D", "--h-line": "#6A2F1B", "--h-ink": "#FFECDF", "--h-sub": "#FFD2B6", "--h-accent": "#FFB588", "--h-land": "#4A1F10", "--h-park": "#24502B", "--h-road": "#7A3A1A", "--h-water": "#1C3B7A" },
} as const;
const INK = { color: "var(--h-ink)" };
const SUB = { color: "var(--h-sub)" };
const CARD = { background: "var(--h-card)", border: "1px solid var(--h-line)" };
/** Textes colorés lisibles sur fond clair / fond nuit. */
const TINT: Record<string, [string, string]> = {
  owner: ["#C42F08", "#FFB588"], sitter: ["#1B50CC", "#A9C4FF"], walker: ["#066B32", "#8FE5B2"], pink: ["#B81F54", "#FFA9C2"], gold: ["#854700", "#FFCB6B"], red: ["#C22323", "#FFA79E"],
};

/** Dessin non cliquable : les vrais boutons de la carte, sans focus clavier ni lecteur d'écran (le texte à côté le dit). */
function Still({ children, className = "" }: { children: ReactNode; className?: string }) {
  const inert = { inert: "" } as Record<string, string>;
  return <span {...inert} aria-hidden="true" className={`pointer-events-none inline-grid place-items-center ${className}`}>{children}</span>;
}
function Pin({ html, scale = 1, className = "" }: { html: string; scale?: number; className?: string }) {
  return <span aria-hidden="true" className={`pointer-events-none inline-grid place-items-center ${className}`} style={scale !== 1 ? { transform: `scale(${scale})` } : undefined} dangerouslySetInnerHTML={{ __html: html }} />;
}

/** Un bout de plan dessiné (parc, rues, eau) : les repères se lisent comme sur la carte. `v` change le cadrage. */
function MiniMap({ v = 0 }: { v?: number }) {
  const t = ["", "translate(160 0) scale(-1 1)", "translate(0 90) scale(1 -1)", "translate(160 90) scale(-1 -1)"][v % 4];
  return (
    <svg aria-hidden="true" viewBox="0 0 160 90" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full" style={{ background: "var(--h-land)" }}>
      <g transform={t}>
        <path d="M-6 -6h62c6 14-4 30-22 34-16 4-30 0-40-6z" fill="var(--h-park)" />
        <path d="M118 96c2-18 18-30 48-30v30z" fill="var(--h-water)" />
        <g fill="none" stroke="var(--h-road)" strokeLinecap="round"><path d="M-8 64C40 54 70 78 168 34" strokeWidth="7" /><path d="M84 -8c-6 34 10 62 4 106" strokeWidth="5" /><path d="M40 98c2-16 10-22 14-32M118 -8c2 22 14 34 48 44" strokeWidth="3.5" /></g>
      </g>
    </svg>
  );
}

/** Carte illustrée : le dessin sur un bout de plan, puis un titre et une phrase. `row` = dessin à gauche sur téléphone. */
function Tile({ pic, title, body, color, v = 0, row = false, wide = false, h = 88 }: { pic: ReactNode; title: string; body: string; color?: string; v?: number; row?: boolean; /** dessin plus large sur téléphone (étiquette sous la photo). */ wide?: boolean; h?: number }) {
  return (
    <li className={`flex min-w-0 overflow-hidden rounded-[20px] ${row ? "flex-row items-stretch sm:flex-col" : "flex-col"}`} style={CARD}>
      <span className={`relative grid shrink-0 place-items-center overflow-hidden ${row ? (wide ? "w-[132px] sm:w-full" : "w-[112px] sm:w-full") : "w-full"}`} style={{ minHeight: h }}>
        <MiniMap v={v} />
        <span className="relative grid place-items-center">{pic}</span>
      </span>
      <span className={`block min-w-0 flex-1 px-3 py-2.5 ${row ? "self-center sm:self-auto" : ""}`}>
        <span className="block font-display text-[14px] font-bold leading-tight [overflow-wrap:anywhere]" style={{ color: color || "var(--h-ink)" }}>{title}</span>
        <span className="mt-1 block text-[13px] leading-snug [overflow-wrap:break-word]" style={SUB}>{body}</span>
      </span>
    </li>
  );
}
/** Ligne : le dessin, un titre (facultatif), une phrase. */
function Row({ pic, title, body, w = 48 }: { pic: ReactNode; title?: ReactNode; body: ReactNode; w?: number }) {
  return (
    <li className="flex min-w-0 items-center gap-3 py-1.5">
      <span className="grid min-h-[46px] shrink-0 place-items-center" style={{ width: w }}>{pic}</span>
      <span className="min-w-0 flex-1">
        {title && <span className="block text-[14px] font-bold leading-tight [overflow-wrap:anywhere]" style={INK}>{title}</span>}
        <span className={`block text-[13px] leading-snug ${title ? "mt-0.5" : ""}`} style={SUB}>{body}</span>
      </span>
    </li>
  );
}
function Box({ title, children, className = "" }: { title?: string; children: ReactNode; className?: string }) {
  return (
    <div className={`mt-3 rounded-[20px] px-3.5 py-3 sm:px-4 ${className}`} style={CARD}>
      {title && <h4 className="font-display text-[15px] font-bold leading-tight" style={INK}>{title}</h4>}
      {children}
    </div>
  );
}

type SecId = "people" | "live" | "buttons" | "reports" | "places" | "more" | "faq";
const SEC: Record<SecId, { icon: AppIconName; bg: string }> = {
  people: { icon: "people", bg: "linear-gradient(135deg,#FD6D1C,#E53715)" },
  live: { icon: "walker", bg: "linear-gradient(135deg,#FC4076,#E02F68)" },
  buttons: { icon: "pin", bg: "linear-gradient(135deg,#2B6AFD,#215DEB)" },
  reports: { icon: "megaphone", bg: "linear-gradient(135deg,#F04A3A,#C22323)" },
  places: { icon: "map", bg: "linear-gradient(135deg,#0A9A45,#078A3C)" },
  more: { icon: "star", bg: "linear-gradient(135deg,#F09300,#B86B00)" },
  faq: { icon: "question", bg: "linear-gradient(135deg,#3D1609,#210702)" },
};
function SecDisc({ id, size }: { id: SecId; size: number }) {
  return <span aria-hidden="true" className="grid shrink-0 place-items-center rounded-full" style={{ width: size, height: size, background: SEC[id].bg }}><AppIcon name={SEC[id].icon} size={Math.round(size * 0.58)} color="#fff" /></span>;
}
function Section({ id, title, lead, tag, children }: { id: SecId; title: string; lead?: string; tag?: string; children: ReactNode }) {
  return (
    <section id={`legend-part-${id}`} aria-labelledby={`legend-sec-${id}`} className="mt-8">
      <div className="flex items-center gap-3">
        <SecDisc id={id} size={38} />
        <h3 id={`legend-sec-${id}`} tabIndex={-1} className="min-w-0 font-display text-[21px] font-bold leading-tight tracking-[-0.02em] outline-none [overflow-wrap:anywhere] sm:text-2xl" style={INK}>{title}</h3>
      </div>
      {tag && <p className="mt-2 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-bold" style={{ background: "var(--h-soft)", color: "var(--h-accent)" }}><AppIcon name="lock" size={13} color="currentColor" />{tag}</p>}
      {lead && <p className="mt-2 text-[15px] leading-snug" style={SUB}>{lead}</p>}
      {children}
    </section>
  );
}
function Fold({ id, pic, title, children }: { id: string; pic: ReactNode; title: string; children: ReactNode }) {
  return (
    <details data-legend-fold={id} className="group mt-2.5 rounded-[20px]" style={CARD}>
      <summary className="flex min-h-[60px] cursor-pointer list-none items-center gap-3 rounded-[20px] px-3.5 py-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#CF3A0B] [&::-webkit-details-marker]:hidden">
        <span className="grid h-11 w-11 shrink-0 place-items-center">{pic}</span>
        <span className="min-w-0 flex-1 font-display text-[15px] font-bold leading-tight [overflow-wrap:anywhere]" style={INK}>{title}</span>
        <span className="shrink-0 transition-transform group-open:rotate-90 motion-reduce:transition-none" style={{ color: "var(--h-accent)" }}><AppIcon name="arrow-right" size={17} color="currentColor" /></span>
      </summary>
      <div className="px-3.5 pb-4 sm:px-4">{children}</div>
    </details>
  );
}
const P = ({ children }: { children: ReactNode }) => <p className="mt-2 whitespace-pre-line text-[13px] leading-snug [overflow-wrap:break-word]" style={SUB}>{children}</p>;

/** Badge « Pionnier » : rond drapeau (même dessin que la fiche membre de /map). */
const PIONEER = '<span style="display:grid;place-items:center;width:40px;height:40px;border-radius:999px;background:linear-gradient(135deg,#F5551A,#E53715);border:1.5px solid #fff"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 21V4"/><path d="M5 4h11l-2 4 2 4H5"/></svg></span>';

// ── La scène du direct : repère 340 × 232. Le tracé passe par les mêmes 5 morceaux fondus que sur la carte. ──
const SCENE_W = 340;
const SCENE_H = 232;
const WALK_PATH: TrailPoint[] = Array.from({ length: 41 }, (_, i) => {
  const u = i / 40; const a = (1 - u) ** 3, b = 3 * u * (1 - u) ** 2, c = 3 * u * u * (1 - u), d = u ** 3;
  return [a * 34 + b * 70 + c * 120 + d * 190, a * 150 + b * 60 + c * 170 + d * 84] as TrailPoint;
});
const [KX, KY] = WALK_PATH[WALK_PATH.length - 1];
function Num({ n, x, y }: { n: number; x: number; y: number }) {
  return <span aria-hidden="true" className="absolute z-[3] grid h-[26px] w-[26px] -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full font-display text-[13px] font-extrabold text-white" style={{ left: `${(x / SCENE_W) * 100}%`, top: `${(y / SCENE_H) * 100}%`, background: "linear-gradient(135deg,#F5551A,#E53715)", boxShadow: "0 0 0 2px #fff" }}>{n}</span>;
}
function LiveScene({ caption, status, meLabel, me, dark }: { caption: string; status: string; meLabel: string; me: Role; dark: boolean }) {
  const at = (x: number, y: number) => ({ left: `${(x / SCENE_W) * 100}%`, top: `${(y / SCENE_H) * 100}%` });
  return (
    <figure className="min-w-0">
      <div className="relative w-full overflow-hidden rounded-[22px]" style={{ aspectRatio: `${SCENE_W} / ${SCENE_H}`, border: "1px solid var(--h-line)" }} data-live-scene-1412="">
        <MiniMap />
        <svg aria-hidden="true" viewBox={`0 0 ${SCENE_W} ${SCENE_H}`} className="absolute inset-0 h-full w-full">
          {fadedTrail612(WALK_PATH).map((part, i) => (
            <polyline key={i} points={part.pts.map((p) => p.join(",")).join(" ")} fill="none" stroke={TRAIL_COLOR_612} strokeWidth={TRAIL_WEIGHT_612} strokeOpacity={part.alpha} strokeLinejoin="round" strokeLinecap="butt" vectorEffect="non-scaling-stroke" />
          ))}
        </svg>
        <span className="absolute -translate-x-1/2 -translate-y-1/2" style={at(KX, KY)}><Pin html={photoPinHtml({ role: "owner", name: "Kathy", avatar: KATHY, followed: true, online: true, size: FRIEND_PHOTO_PX_641 })} /></span>
        <span className="absolute -translate-x-1/2 -translate-y-1/2" style={at(298, 106)}><Pin html={photoPinHtml({ role: me, name: meLabel, me: true, meLabel, size: ME_PX_1111 })} /></span>
        <span className="absolute -translate-x-1/2 -translate-y-1/2" style={at(268, 34)}><Pin html={profilePinHtml2610({ roles: ["sitter"], dark })} /></span>
        <Num n={1} x={KX + 40} y={KY - 24} />
        <Num n={2} x={54} y={88} />
        {/* Pastille du suivi : la même que sur la carte. */}
        <span className="absolute inset-x-0 bottom-3 flex justify-center">
          <span aria-hidden="true" className="relative inline-flex min-h-[44px] items-center gap-2 rounded-full bg-cream py-1 pl-1 pr-3 text-xs font-bold text-[#210702] shadow-[0_8px_24px_-6px_rgba(164,27,75,0.45)] ring-1 ring-[#FFDCE6]">
            <FollowPillBody1412 name="Kathy" avatar={KATHY} role="owner" lost={false} status={status} />
            <AppIcon name="arrow-right" size={14} color="#E13069" className="-rotate-90" />
            <span className="absolute -right-2 -top-3 grid h-[26px] w-[26px] place-items-center rounded-full font-display text-[13px] font-extrabold text-white" style={{ background: "linear-gradient(135deg,#F5551A,#E53715)", boxShadow: "0 0 0 2px #fff" }}>3</span>
          </span>
        </span>
      </div>
      <figcaption className="mt-2 text-center text-[13px] font-semibold leading-snug" style={SUB}>{caption}</figcaption>
    </figure>
  );
}

// ── Le bouton PawMap du menu de l'app (667) : mêmes couleurs, mêmes ondes que `paw_tab_bar.dart` (repère 62 × 30). ──
// Vert = moi en direct, blanc = un ami. Le vert a un liseré crème pour rester lisible sur la barre, comme dans l'app.
const MENU_BAR_667: Record<Role, [string, string]> = { owner: ["#F5551A", "#C9400E"], sitter: ["#2B6AFD", "#1B50CC"], walker: ["#078A3C", "#066B32"] };
const WAVES_667 = ["M43.72 7.05A15 15 0 0 1 43.72 22.95M18.28 7.05A15 15 0 0 0 18.28 22.95", "M48.66 5.61A20 20 0 0 1 48.66 24.39M13.34 5.61A20 20 0 0 0 13.34 24.39"];
function MenuTile667({ role, mine, title, body }: { role: Role; mine: boolean; title: string; body: string }) {
  const [bar, rim] = MENU_BAR_667[role];
  const w = { fill: "none", strokeLinecap: "round" as const };
  return (
    <li className="flex min-w-0 items-center gap-3 rounded-[20px] px-3 py-3" style={CARD} data-menu-667={mine ? "me" : "friend"}>
      <span aria-hidden="true" className="grid h-[76px] w-[104px] shrink-0 content-center justify-items-center rounded-[20px]" style={{ background: bar, boxShadow: `inset 0 -5px 0 ${rim}` }}>
        <span className="relative block h-[40px] w-[74px]">
          <svg viewBox="0 0 62 30" className="absolute left-0 top-0 h-[36px] w-[74px]">
            {WAVES_667.map((d) => (
              <g key={d}>
                {mine && <path d={d} {...w} stroke="#FFFAF1" strokeWidth={4} />}
                <path d={d} {...w} stroke={mine ? "#09B950" : "#FFFFFF"} strokeWidth={2} />
              </g>
            ))}
          </svg>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/mascotte.svg" alt="" width={40} height={40} className="absolute left-1/2 top-[2px] h-[40px] w-[40px] -translate-x-1/2" draggable={false} />
        </span>
        <span className="mt-0.5 font-display text-[11px] font-semibold leading-[14px] text-cream">PawMap</span>
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-display text-[14px] font-bold leading-tight [overflow-wrap:anywhere]" style={INK}>{title}</span>
        <span className="mt-1 block text-[13px] leading-snug [overflow-wrap:break-word]" style={SUB}>{body}</span>
      </span>
    </li>
  );
}

const CATS: [string, string][] = [["vet", "map_cat_vet"], ["shop", "map_cat_shop"], ["groomer", "map_cat_groomer"], ["park", "map_cat_park"], ["beach", "map_cat_beach"], ["water", "map_cat_water"], ["trainer", "map_cat_trainer"], ["hotel", "map_cat_hotel"], ["restaurant", "map_cat_restaurant"], ["other", "map_cat_other"]];
const LEVELS: { t: HelpKey1412; bg: string; types: string[] }[] = [
  { t: "r_red", bg: "linear-gradient(135deg,#E63131,#C22323)", types: ["poison", "trap", "aggressive_dog"] },
  { t: "r_orange", bg: "linear-gradient(135deg,#F5551A,#CF3A0B)", types: ["construction", "water_broken", "heat_hot_ground"] },
  { t: "r_blue", bg: "linear-gradient(135deg,#2B6AFD,#215DEB)", types: ["lost_pet", "found_pet", "water_active"] },
];

/**
 * `role` absent = la carte publique (accueil, /pawmap) : ses propres boutons, et « Avec ton compte » sur ce que seule
 * la carte connectée montre. Avec `role` (/map) : les boutons de CE rôle. `compact` = la petite carte de l'accueil.
 * `dark` = le mode nuit de la carte.
 */
export function PawMapLegendModal({ open, onClose, role, compact = false, dark = false }: { open: boolean; onClose: () => void; role?: Role; compact?: boolean; dark?: boolean }) {
  // Tous les hooks AVANT le retour anticipé (un hook placé après « if (!open) return null » plante la page en production).
  const { t, lang } = useT();
  const month1910 = useMonth1910(); // 15/12 — la peluche de l'aide porte la tenue du mois en cours
  const panelRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const tocRef = useRef<HTMLElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const [showBack, setShowBack] = useState(false);
  // Balade d'exemple : partie il y a 12 minutes, une fois pour toutes.
  const [now0] = useState(() => Date.now());
  useEffect(() => {
    if (!open) return;
    setShowBack(false);
    const before = document.activeElement as HTMLElement | null;
    closeRef.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.stopPropagation(); onCloseRef.current(); return; }
      // Le clavier reste dans la fenêtre : Tab après le dernier élément revient au premier, et inversement ; si un clic
      // dans le texte a fait perdre le focus, il revient dans l'aide, jamais dans la page derrière.
      if (e.key !== "Tab" || !panelRef.current) return;
      const items = [...panelRef.current.querySelectorAll<HTMLElement>("button:not([tabindex='-1']), a[href], summary")].filter((x) => !x.closest("[inert]") && x.getClientRects().length > 0);
      const first = items[0], last = items[items.length - 1], cur = document.activeElement;
      if (!first) return;
      const out = !panelRef.current.contains(cur);
      if (e.shiftKey ? out || cur === first : out || cur === last) { e.preventDefault(); (e.shiftKey ? last : first).focus(); }
    };
    window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("keydown", onKey); before?.focus?.({ preventScroll: true }); };
  }, [open]);
  if (!open) return null;

  const h = (k: HelpKey1412) => h1412(lang, k);
  const full = role !== undefined;
  const me: Role = role ?? "owner";
  const tint = (k: string) => TINT[k][dark ? 1 : 0];
  const solid = ROLE_SOLID_UI[me];
  const started = now0 - 12 * 60_000;
  const minTxt = (n: number) => t("ago_min").replace("{n}", String(n));
  const fmtInt = (v: number): string => { try { return new Intl.NumberFormat(lang, { useGrouping: "always" } as unknown as Intl.NumberFormatOptions).format(v); } catch { return String(v); } };
  const seenTxt = t("friend_seen_ago").replace("{ago}", minTxt(12));
  const noop = () => {};
  const account = full ? undefined : h("account");
  const symbolsBtn = (name: string) => <PawSymbol name={name} size={21} />;

  const toc: { id: SecId; title: string }[] = [
    { id: "people", title: h("s_people") }, { id: "live", title: h("s_live") }, { id: "buttons", title: h("s_btn") }, { id: "reports", title: h("s_rep") },
    { id: "places", title: h("s_places") }, { id: "more", title: h("s_more") }, { id: "faq", title: t("h587_faq_title") },
  ];
  const reduceMotion = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  // Défile DANS la fenêtre, jamais la page derrière.
  const goTo = (id: SecId) => {
    const box = scrollRef.current;
    const target = document.getElementById(`legend-part-${id}`);
    if (!box || !target) return;
    const top = target.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop - 12;
    box.scrollTo({ top: Math.max(0, top), behavior: reduceMotion() ? "auto" : "smooth" });
    document.getElementById(`legend-sec-${id}`)?.focus({ preventScroll: true });
  };
  const backToToc = () => {
    scrollRef.current?.scrollTo({ top: 0, behavior: reduceMotion() ? "auto" : "smooth" });
    tocRef.current?.querySelector<HTMLButtonElement>("button")?.focus({ preventScroll: true });
  };
  const onScroll = () => {
    const box = scrollRef.current;
    const nav = tocRef.current;
    if (!box || !nav) return;
    const past = box.scrollTop > nav.offsetTop + nav.offsetHeight;
    if (past !== showBack) setShowBack(past);
  };
  // La carte publique ne montre ni amis, ni lieux, ni signalements : son coup d'œil non plus.
  const glance: [string, string][] = !full ? [
    [pinWithPhoto({ roles: ["sitter"] }, PAUL), h("person")],
    [clusterHtml2610({ counts: { sitter: 2, walker: 1 }, total: 3, dark }), h("group")],
    [spotPinHtml("path_walk", false, { size: 30 }), t("legend_spot")],
  ] : [
    [pinWithPhoto({ roles: ["sitter"] }, PAUL), h("person")],
    [photoPinHtml({ role: "owner", name: "Kathy", avatar: KATHY, heart: true, size: FRIEND_PHOTO_PX_641 }), t("legend_friend")],
    [clusterHtml2610({ counts: { sitter: 2, walker: 1, owner: 1 }, total: 4, dark }), h("group")],
    [placePinHtml("vet", 26), t("legend_place")],
    [spotPinHtml("path_walk", false, { size: 30 }), t("legend_spot")],
    [alertPin("hazard", 36), h("alert")],
  ];
  const signs: [string, string][] = [
    [profilePinHtml2610({ roles: ["sitter"], verified: true }), h("verified")],
    [profilePinHtml2610({ roles: ["walker"], availableDot: true }), h("available")],
    [profilePinHtml2610({ roles: ["sitter"], premium: true }), h("premium")],
    [profilePinHtml2610({ roles: ["walker"], boosted: true }), h("boost")],
    [profilePinHtml2610({ roles: ["sitter"], pawFollow: true }), h("follow")],
  ];
  const jewel = (pal: (typeof JEWEL)[keyof typeof JEWEL], icon: string) => <Still><PawJewel palette={pal} icon={icon} label="" /></Still>;
  const eyeBtn = (state: "all" | "friends" | "hidden") => (
    <Still><CapsuleBtn dark={dark} color={solid} label="" pressed={state !== "all"} onClick={noop} badge={state === "friends" ? <span className="block h-[9px] w-[9px] rounded-full" style={{ background: "#FC4076", boxShadow: "0 0 0 1.5px #FFFFFF" }} /> : undefined}><EyeIcon state={state} /></CapsuleBtn></Still>
  );
  const walkBtn = (on: boolean) => (
    <Still className="justify-items-center">
      {on && <WalkBadge startedAt={started} followers={2} nowTs={now0} t={t} />}
      <WalkButton664 live={on} startedAt={on ? started : null} title="" status="" aria={() => ""} onClick={noop} />
      <WalkLabel664 live={on} text={t(on ? "p601_pawmap590_walk_live" : "p601_pawmap590_walk")} />
    </Still>
  );
  const seeIcon: Record<keyof typeof SEE_FAMILIES_1412, AppIconName> = { friends: "friends", owner: "paw", sitter: "home", walker: "walker", places: "pin", spots: "star", reports: "megaphone", requests: "megaphone" };
  const whiteBtn = (name: AppIconName) => <Still className="h-11 w-11 rounded-full bg-white text-[#210702] shadow-lg"><AppIcon name={name} size={21} /></Still>;

  return (
    <div
      className="fixed inset-0 z-[3000] flex items-end justify-center bg-[#210702]/55 p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pawmap-legend-title"
      onClick={onClose}
      data-help-1412={dark ? "dark" : "light"}
    >
      <PawMapFonts />
      <style dangerouslySetInnerHTML={{ __html: `${PAWMAP_KEYFRAMES}${PAWMAP_2610_CSS}${JEWEL_CSS}${WALK_CSS_664}@media (prefers-reduced-motion: reduce){[data-help-1412] *{animation:none !important}}` }} />
      <div
        ref={panelRef}
        className="relative flex max-h-[92vh] w-full max-w-[760px] flex-col overflow-hidden rounded-t-[28px] shadow-2xl sm:max-h-[90vh] sm:rounded-[28px]"
        style={{ ...(THEME[dark ? "dark" : "light"] as Record<string, string>), background: "var(--h-bg)" }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Bandeau de marque : le chiot repère sur le dégradé officiel. La croix reste toujours à portée. */}
        <div className="hps-brand flex shrink-0 items-center gap-3 py-3.5 pl-4 pr-3 sm:gap-4 sm:py-5 sm:pl-7 sm:pr-5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/mascotte.svg" alt="" width={64} height={64} className="hps-mascotte h-[58px] w-[58px] shrink-0 object-contain sm:h-[76px] sm:w-[76px]" />
          <div className="min-w-0 flex-1">
            <h2 id="pawmap-legend-title" className="font-display text-[21px] font-bold leading-[1.12] tracking-[-0.02em] text-white [overflow-wrap:anywhere] sm:text-[28px]">{h("title")}</h2>
            <p className="mt-1 text-[14px] font-medium leading-snug text-white sm:text-[16px]">{h("sub")}</p>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label={t("map_close")}
            className="grid h-11 w-11 shrink-0 place-items-center self-start rounded-full bg-white text-[#CF3A0B] transition hover:bg-[#FFEBDE] focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M6 18L18 6" /></svg>
          </button>
        </div>

        <div ref={scrollRef} onScroll={onScroll} data-legend-scroll="" className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-6 pt-4 sm:px-7 sm:pb-8 sm:pt-6">
          {/* En un coup d'œil : 6 repères, 6 mots. */}
          <div className="rounded-[22px] p-3.5" style={{ background: "var(--h-soft)" }}>
            <p className="font-display text-[15px] font-bold" style={INK}>{h("glance")}</p>
            <ul className={`mt-2.5 grid grid-cols-3 gap-x-2 gap-y-3 ${full ? "sm:grid-cols-6" : ""}`}>
              {glance.map(([html, label]) => (
                <li key={label} className="flex min-w-0 flex-col items-center text-center">
                  <span className="grid h-[46px] place-items-center"><Pin html={html} /></span>
                  <span className="mt-1 w-full text-[12.5px] font-bold leading-tight [overflow-wrap:anywhere]" style={INK}>{label}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Sommaire cliquable. */}
          <nav ref={tocRef} aria-label={t("toc3009_title")} className="mt-3 flex flex-wrap gap-2">
            {toc.map((x) => (
              <button
                key={x.id}
                type="button"
                data-toc={x.id}
                onClick={() => goTo(x.id)}
                className="inline-flex min-h-[44px] max-w-full items-center gap-2 rounded-full py-1.5 pl-1.5 pr-3.5 text-left text-[13.5px] font-bold leading-tight transition hover:brightness-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#CF3A0B]"
                style={{ ...CARD, ...INK }}
              >
                <SecDisc id={x.id} size={30} />
                <span className="min-w-0 [overflow-wrap:anywhere]">{x.title}</span>
              </button>
            ))}
          </nav>

          {/* ── 1. LES GENS ── */}
          <Section id="people" title={h("s_people")} lead={h("p_lead")}>
            <ul className="mt-3 grid gap-2.5 sm:grid-cols-3">
              {full
                ? <Tile row pic={<Pin scale={1.35} html={profilePinHtml2610({ roles: ["owner"] })} />} title={t("legend_member_owner")} body={h("owner")} color={tint("owner")} />
                : <Tile row wide pic={<span className="flex flex-col items-center gap-1"><Pin html={publicRequestBubbleHtml("sitting", p1617(lang, "bubble_sitting"))} /><Pin html={publicRequestBubbleHtml("walk", p1617(lang, "bubble_walk"))} /></span>} title={t("legend_request")} body={h("request")} color={tint("owner")} />}
              <Tile row v={1} pic={<Pin scale={1.35} html={profilePinHtml2610({ roles: ["sitter"] })} />} title={t("legend_member_sitter")} body={h("sitter")} color={tint("sitter")} />
              <Tile row v={2} pic={<Pin scale={1.35} html={profilePinHtml2610({ roles: ["walker"] })} />} title={t("legend_member_walker")} body={h("walker")} color={tint("walker")} />
            </ul>
            <ul className={`mt-2.5 grid grid-cols-2 gap-2.5 ${full ? "sm:grid-cols-3" : ""}`}>
              {full && <Tile v={3} h={96} pic={<span className="-mt-4"><Pin html={photoPinHtml({ role: me, name: t("legend_me_label"), me: true, size: ME_PX_1111, meLabel: t("legend_me_label") })} /></span>} title={t("legend_me")} body={h("me")} />}
              {full && <Tile h={96} pic={<Pin scale={1.2} html={photoPinHtml({ role: "owner", name: "Kathy", avatar: KATHY, heart: true, online: true, size: FRIEND_PHOTO_PX_641 })} />} title={t("legend_friend")} body={h("friend")} color={tint("pink")} />}
              {me === "owner"
                ? <Tile v={1} h={96} pic={<Pin html={profilePinHtml2610({ roles: ["sitter"], selected: true, pop: false, prices: [{ role: "sitter", amount: "20 €", unit: "" }], dark })} className="mt-9" />} title={h("price_t")} body={h("price")} />
                : <Tile v={1} h={96} pic={<span className="relative mt-9 grid place-items-center"><Pin html={requestBubbleHtml({ service: "walk", priceLabel: null })} /><Pin className="absolute left-1/2 top-0" html={priceBubbleHtml2610([{ role: "owner", amount: "20 €", unit: "" }], 4, { dark })} /></span>} title={h("budget_t")} body={h("budget")} />}
              {full && <Tile v={2} h={96} pic={<span className="flex items-center gap-5"><Pin html={profilePinHtml2610({ roles: ["sitter", "walker"] })} /><Pin html={profilePinHtml2610({ roles: ["owner", "sitter", "walker"] })} /></span>} title={h("multi_t")} body={h("multi")} />}
              <Tile v={3} h={96} pic={<Pin scale={1.25} html={clusterHtml2610({ counts: full ? { sitter: 2, walker: 1, owner: 1 } : { sitter: 2, walker: 1 }, total: full ? 4 : 3, dark })} />} title={h("group")} body={h("group_b")} />
              {full && <Tile h={96} pic={<span className="flex items-center gap-5"><Pin scale={1.15} html={requestBubbleHtml({ service: "sitting", priceLabel: null })} /><Pin scale={1.15} html={requestBubbleHtml({ service: "walk", priceLabel: null })} /></span>} title={t("legend_request")} body={h("request")} color={tint("owner")} />}
            </ul>
            <Box title={h("signs_t")}>
              <ul className="mt-1.5 grid gap-x-5 sm:grid-cols-2">
                <Row w={46} pic={<Pin html={pinWithPhoto({ roles: ["sitter"] }, PAUL)} />} body={h("photo")} />
                {signs.filter((_, i) => full || i === 0 || i === 1 || i === 3).map(([html, txt]) => <Row key={txt} w={46} pic={<Pin html={html} />} body={txt} />)}
              </ul>
              {full && <p className="mt-2 rounded-2xl px-3 py-2 text-[13px] font-semibold leading-snug" style={{ background: "var(--h-soft)", ...INK }}>{h("halo")}</p>}
            </Box>
          </Section>

          {/* ── 2. LE DIRECT ── */}
          <Section id="live" title={h("s_live")} lead={h("l_lead")} tag={account}>
            <div className="mt-3 grid gap-4 sm:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] sm:items-center">
              <LiveScene caption={h("l_scene")} status={`${t("live_state_live")} · ${t("ago_s").replace("{n}", "4")}`} meLabel={t("legend_me_label")} me={me} dark={dark} />
              <ol className="space-y-3">
                {([["l1_t", "l1"], ["l2_t", "l2"], ["l3_t", "l3"]] as [HelpKey1412, HelpKey1412][]).map(([a, b], i) => (
                  <li key={a} className="flex items-start gap-3">
                    <span aria-hidden="true" className="grid h-[30px] w-[30px] shrink-0 place-items-center rounded-full font-display text-[15px] font-extrabold text-white" style={{ background: "linear-gradient(135deg,#F5551A,#E53715)" }}>{i + 1}</span>
                    <span className="min-w-0 pt-0.5">
                      <span className="block font-display text-[15px] font-bold leading-tight" style={INK}>{h(a)}</span>
                      <span className="mt-0.5 block text-[13.5px] leading-snug" style={SUB}>{h(b)}</span>
                    </span>
                  </li>
                ))}
              </ol>
            </div>
            <h4 className="mt-5 font-display text-[16px] font-bold" style={INK}>{h("menu_t")}</h4>
            <ul className="mt-2 grid gap-2.5 sm:grid-cols-2">
              <MenuTile667 role={me} mine title={h("menu_me_t")} body={h("menu_me")} />
              <MenuTile667 role={me} mine={false} title={h("menu_friend_t")} body={h("menu_friend")} />
            </ul>
            <P>{h("menu_tap")}</P>
            <h4 className="mt-5 font-display text-[16px] font-bold" style={INK}>{h("st_t")}</h4>
            <ul className="mt-2 grid gap-2.5 sm:grid-cols-3">
              <Tile row wide v={1} h={96} pic={<Pin html={photoPinHtml({ role: "owner", name: "Kathy", avatar: KATHY, followed: true, online: true, size: FRIEND_PHOTO_PX_641 })} />} title={t("live_state_live")} body={h("st_live")} color={tint("pink")} />
              <Tile row wide v={2} h={96} pic={<span className="-mt-5"><Pin html={photoPinHtml({ role: "owner", name: "Kathy", avatar: KATHY, followed: true, lost: true, online: false, caption: t("live_state_lost"), size: FRIEND_PHOTO_PX_641 })} /></span>} title={t("live_state_lost")} body={h("st_lost")} color={tint("owner")} />
              <Tile row wide v={3} h={96} pic={<span className="-mt-5"><Pin scale={seenTxt.length > 20 ? 0.8 : 1} html={photoPinHtml({ role: "owner", name: "Kathy", avatar: KATHY, heart: true, caption: seenTxt, size: FRIEND_PHOTO_PX_641 })} /></span>} title={seenTxt} body={h("st_seen")} />
            </ul>
            <Box title={h("you_t")}>
              <div className="mt-2 flex items-center gap-4">
                <span className="grid w-[64px] shrink-0 place-items-center">{walkBtn(true)}</span>
                <div className="min-w-0 flex-1">
                  <p className="text-[13.5px] leading-snug" style={SUB}>{h("you")}</p>
                  <Link href="/download" className="mt-1 inline-flex min-h-[44px] items-center gap-1.5 text-[13.5px] font-bold underline-offset-2 hover:underline" style={{ color: "var(--h-accent)" }}><AppIcon name="download" size={16} color="currentColor" />{t("nav_download")}</Link>
                </div>
              </div>
            </Box>
            <Box title={t("v587_title")}>
              <ul className="mt-1.5">
                {(["all", "friends", "hidden"] as const).map((v) => (
                  <Row key={v} w={full ? 104 : 48} title={t(`v587_${v}_t`)} body={t(`v587_${v}_d`)} pic={
                    <span className="flex items-center gap-2">{eyeBtn(v)}{full && <Pin html={photoPinHtml({ role: me, name: t("legend_me_label"), me: true, size: ME_PX_1111, friendsOnly: v !== "all" }).replace(/<span style="position:absolute;top:43px[^>]*>[^<]*<\/span>/, "")} />}</span>
                  } />
                ))}
              </ul>
              <p className="mt-2 rounded-2xl px-3 py-2 text-[13px] font-semibold leading-snug" style={{ background: "var(--h-soft)", ...INK }}>{h("eye")}</p>
            </Box>
          </Section>

          {/* ── 3. LES BOUTONS ── */}
          <Section id="buttons" title={h("s_btn")} lead={h("b_lead")}>
            {full ? (
              <>
                <Box title={h("b_top")}>
                  <ul className="mt-1.5 grid gap-x-5 sm:grid-cols-2">
                    <Row pic={<Still className="h-[34px] w-[34px] rounded-full"><span className="grid h-[34px] w-[34px] place-items-center rounded-full" style={{ background: "linear-gradient(135deg,#FC4076,#E02F68)", border: "1.5px solid #fff" }}><AppIcon name="friends" size={18} color="#fff" /></span></Still>} title={t("map_friends_btn")} body={h("f_friends")} />
                    <Row pic={<Still><TopBtn2610 role={me} icon="question_mark" label="" onClick={noop} /></Still>} title={t("p589_t_legendbtn")} body={h("f_help")} />
                    <Row pic={<Still><TopBtn2610 role={me} icon="search" label="" onClick={noop} /></Still>} title={t("h587_t_search")} body={h("f_search")} />
                    <Row pic={<Still><TopBtn2610 role={me} icon="refresh" label="" onClick={noop} /></Still>} title={t("p589_refresh")} body={h("f_refresh")} />
                    <Row pic={<Still><TopBtn2610 role={me} icon="settings" label="" onClick={noop} /></Still>} title={t("p589_options")} body={h("f_options")} />
                  </ul>
                </Box>
                <Box title={h("b_left")}>
                  <ul className="mt-1.5 grid gap-x-5 sm:grid-cols-2">
                    <Row title={t("ppr607_btn")} body={h("f_points")} pic={
                      // eslint-disable-next-line @next/next/no-img-element
                      <Still><PawJewel palette={JEWEL_PAWPOINTS} label=""><img src="/plush/teddy.png" alt="" width={26} height={26} className="relative h-[26px] w-[26px] object-contain" /></PawJewel></Still>
                    } />
                    <Row pic={jewel(JEWEL.around, "explore_nearby")} title={t("p601_pawmap_btn_around")} body={h("f_around")} />
                    <Row pic={jewel(JEWEL.route, "route")} title={t("p601_pawmap_btn_directions")} body={h("f_route")} />
                    <Row pic={jewel(JEWEL.friends, "group")} title={t("p601_v565_live_friends_title")} body={h("f_live")} />
                    <Row pic={jewel(JEWEL.chat, "forum")} title={t("dash_card_messages_title")} body={h("f_chat")} />
                    <Row pic={jewel(JEWEL.photo, "photo_camera")} title={t("p601_pawmap_btn_spot_photo")} body={h("f_photo")} />
                    <Row pic={jewel(JEWEL.spots, "award_star")} title={t("p601_pawmap_view_spots_btn")} body={h("f_spots")} />
                    <Row pic={jewel(JEWEL.tag, "add_location_alt")} title={t("p601_pawmap_tag_spot")} body={h("f_tag")} />
                    <Row pic={jewel(JEWEL.report, "warning")} title={t("p601_pawmap_btn_send")} body={h("f_report")} />
                  </ul>
                </Box>
                <Box title={h("b_right")}>
                  <ul className="mt-1.5 grid gap-x-5 sm:grid-cols-2">
                    <Row w={68} pic={jewel(JEWEL_ROLE[me] as unknown as (typeof JEWEL)["chat"], "my_location")} title={t("map_locate_btn")} body={h("f_locate")} />
                    <Row w={68} pic={<Still><span className="flex -space-x-5"><CapsuleBtn dark={dark} color={solid} label="" onClick={noop}>{symbolsBtn("add")}</CapsuleBtn><CapsuleBtn dark={dark} color={solid} label="" onClick={noop}>{symbolsBtn("remove")}</CapsuleBtn></span></Still>} title={h("f_zoom_t")} body={h("f_zoom")} />
                    <Row w={68} pic={<Still><CapsuleBtn dark={dark} color={solid} label="" onClick={noop}>{symbolsBtn("public")}</CapsuleBtn></Still>} title={t("p601_pawmap601_satellite")} body={h("f_sat")} />
                    <Row w={68} pic={<Still><CapsuleBtn dark={dark} color="#FC4076" label="" pressed onClick={noop}>{symbolsBtn("groups")}</CapsuleBtn></Still>} title={t("map_members_show")} body={h("f_everyone")} />
                    <Row w={68} pic={<Still><PawJewel palette={JEWEL.feed} icon="tour" label="" badge={<JewelDot />} /></Still>} title={t("p601_pawmap_view_reports_btn")} body={h("f_feed")} />
                    <Row w={68} pic={walkBtn(false)} title={t("p601_pawmap590_walk")} body={h("f_walk")} />
                    <Row w={68} pic={eyeBtn("all")} title={t("p601_pawmap586_vis_btn")} body={h("f_eye")} />
                    <Row w={68} pic={<Still className="justify-items-center"><MainMapBtnBody1412 role={me} dark={dark} label={t(me === "owner" ? "m586_publish" : "map_seek_requests")} /></Still>} title={t(me === "owner" ? "m586_publish" : "map_seek_requests")} body={h(me === "owner" ? "f_publish" : "f_requests")} />
                    <Row w={68} pic={<Still><BarEditBtn dark={dark} label="" onClick={noop} /></Still>} title={t("p601_pawmap_rail_customize")} body={h("f_edit")} />
                    <Row w={68} pic={<Still className="relative h-12 w-12"><span className="absolute left-1/2 top-0 block h-[52px] w-0"><BarTab side="left" collapsed={false} dark={dark} color={solid} menu={MENU_PALETTE[me]} label="" onClick={noop} className="-ml-4" /></span></Still>} title={h("f_tabs_t")} body={h("f_tabs")} />
                  </ul>
                </Box>
                <Box title={t("m586_see_title")}>
                  <p className="mt-1 text-[13px] leading-snug" style={SUB}>{h("see")}</p>
                  <ul className="mt-2.5 flex flex-wrap gap-1.5">
                    {(Object.keys(SEE_FAMILIES_1412) as (keyof typeof SEE_FAMILIES_1412)[]).map((k) => (
                      <li key={k} className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl px-2.5 text-[12.5px] font-bold" style={{ background: SEE_FAMILIES_1412[k].bg, color: SEE_FAMILIES_1412[k].fg, boxShadow: dark && k === "spots" ? "inset 0 0 0 1px #FFB437" : undefined }}>
                        {k === "reports" ? <svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor" aria-hidden="true"><path d="M12 2.8 22.6 21H1.4z" /><path d="M10.9 9h2.2v6h-2.2zM10.9 16.5h2.2v2.2h-2.2z" fill="#E22F2F" /></svg> : <AppIcon name={seeIcon[k]} size={15} color="currentColor" />}
                        {t(SEE_FAMILIES_1412[k].label)}
                      </li>
                    ))}
                  </ul>
                </Box>
              </>
            ) : (
              <Box>
                <ul className="grid gap-x-5 sm:grid-cols-2">
                  <Row pic={whiteBtn("question")} title={t("p589_t_legendbtn")} body={h("f_help")} />
                  {!compact && <Row pic={whiteBtn("moon")} title={t("map_dark_mode")} body={h("f_moon")} />}
                  {!compact && <Row pic={<Still className="h-11 w-11 rounded-full bg-white text-[#1B50CC] shadow-lg"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg></Still>} title={t("v609_filter_verified")} body={h("f_verified")} />}
                  <Row pic={<Still className="h-9 w-11 rounded-full bg-cream text-[13px] font-bold text-[#210702] shadow-lg">12</Still>} title={h("f_count_t")} body={h("f_count")} />
                </ul>
              </Box>
            )}
          </Section>

          {/* ── 4. LES SIGNALEMENTS ── */}
          <Section id="reports" title={h("s_rep")} lead={h("r_lead")} tag={account}>
            <ul className="mt-3 grid gap-2.5 sm:grid-cols-3">
              {LEVELS.map((l) => (
                <li key={l.t} className="min-w-0 overflow-hidden rounded-[20px]" style={CARD}>
                  <p className="px-3 py-2 font-display text-[14px] font-bold leading-tight text-white" style={{ background: l.bg }}>{h(l.t)}</p>
                  <ul className="grid grid-cols-3 gap-1 px-1.5 py-3">
                    {l.types.map((ty) => (
                      <li key={ty} className="flex min-w-0 flex-col items-center text-center">
                        <Pin html={alertPin(ty, 40)} />
                        <span className="mt-1 w-full hyphens-auto text-[11.5px] font-semibold leading-tight [overflow-wrap:anywhere]" style={INK}>{t(`map_rtype_${ty}`)}</span>
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
            <Box>
              <ul>
                {full && <Row w={50} pic={<Still><PawJewel palette={JEWEL.feed} icon="tour" label="" badge={<JewelDot />} /></Still>} body={h("r_show")} />}
                <Row w={50} pic={<Pin html={alertPin("poison", 44, true)} />} body={h("r_fresh")} />
                <Row w={50} pic={<span aria-hidden="true" className="grid h-10 w-10 place-items-center rounded-full" style={{ background: "linear-gradient(135deg,#0A9A45,#078A3C)" }}><AppIcon name="check" size={20} color="#fff" /></span>} body={h("r_confirm")} />
              </ul>
            </Box>
            <Box>
              <ul className="grid gap-x-5 sm:grid-cols-2">
                <Row pic={<Pin html={alertPin("hazard", 38)} />} title={t("r610_danger_t")} body={h("r_danger")} />
                <Row pic={<Pin html={alertPin("lost_pet", 38)} />} title={t("r610_lost_t")} body={h("r_lost")} />
                <Row pic={<Pin html={alertPin("construction", 38)} />} title={t("r610_comfort_t")} body={h("r_comfort")} />
                <Row pic={<span aria-hidden="true" className="grid h-9 w-9 place-items-center rounded-full" style={{ background: "linear-gradient(135deg,#FC4076,#E02F68)" }}><AppIcon name="heart-fill" size={18} color="#fff" /></span>} title={t("r610_sam_t")} body={h("r_sam")} />
              </ul>
            </Box>
          </Section>

          {/* ── 5. LES LIEUX ET LES PAWSPOTS ── */}
          <Section id="places" title={h("s_places")} lead={h("pl_lead")}>
            <Box>
              {account && <p className="mb-1 text-[12px] font-bold" style={{ color: "var(--h-accent)" }}>{account}</p>}
              <ul className="grid grid-cols-2 gap-x-2 gap-y-1 sm:grid-cols-5 sm:gap-y-3">
                {CATS.map(([c, k]) => (
                  <li key={c} className="flex min-w-0 items-center gap-2 py-1 sm:flex-col sm:py-0 sm:text-center">
                    <Pin html={placePinHtml(c, 26)} />
                    <span className="min-w-0 hyphens-auto text-[12.5px] font-semibold leading-tight [overflow-wrap:anywhere] sm:w-full" style={INK}>{t(k)}</span>
                  </li>
                ))}
              </ul>
            </Box>
            <ul className={`mt-2.5 grid grid-cols-2 gap-2.5 ${full ? "sm:grid-cols-4" : "max-sm:[&>li:last-child]:col-span-2 sm:grid-cols-3"}`}>
              {full && <Tile h={96} pic={<Pin html={placeClusterHtml(6, "park", dark)} />} title={t("legend_place_group")} body={h("pl_group")} color={tint("walker")} />}
              <Tile v={1} h={96} pic={<Pin html={spotPinHtml("path_walk", false)} />} title={t("legend_spot")} body={h("spot")} />
              <Tile v={2} h={96} pic={<Pin html={spotPinHtml("path_walk", true)} />} title={t("legend_spot_gold")} body={h("gold")} color={tint("gold")} />
              <Tile v={3} h={96} pic={<Pin html={spotClusterHtml(3)} />} title={h("sgroup_t")} body={h("sgroup")} />
            </ul>
          </Section>

          {/* ── 6. LES BONUS (repliés) ── */}
          <Section id="more" title={h("s_more")} tag={account}>
            <Fold id="plush" title={t("help607_plush_title")} pic={
              // eslint-disable-next-line @next/next/no-img-element
              <img src="/plush/v667/teddy.png" alt="" width={42} height={42} className="h-[42px] w-[42px] object-contain" />
            }>
              <P>{h("plush")}</P>
              <ul className="mt-3 grid grid-cols-5 gap-1.5" data-legend-gallery="plush">
                {["teddy", "bunny", "kitty", "puppy", "fox"].map((ty, i) => (
                  <li key={ty} className="flex min-w-0 flex-col items-center rounded-2xl px-1 py-2 text-center" style={{ background: "var(--h-soft)" }}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={`/plush/v667/${ty}.png`} alt="" width={44} height={44} loading="lazy" className="h-11 w-11 object-contain" />
                    <span className="mt-1 w-full text-[11px] font-bold leading-tight [overflow-wrap:anywhere]" style={INK}>{t(`help607_plush_names_${i + 1}`)}</span>
                  </li>
                ))}
              </ul>
              <ul className="mt-2">
                <Row w={50} title={t("help607_plush_gold")} body={<span className="whitespace-pre-line">{t("help607_plush_bonus")}</span>} pic={
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src="/plush/v667/teddy_gold.png" alt="" width={48} height={48} loading="lazy" className="h-12 w-12 object-contain" />
                } />
                <Row w={50} title={t("p1910_month_t")} body={h("month")} pic={
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={monthPlushSrc1910("fox", month1910?.theme)} alt="" width={50} height={50} loading="lazy" data-legend-month="" className="h-[50px] w-[50px] object-contain" />
                } />
              </ul>
            </Fold>
            <Fold id="ranks" title={t("help611_ranks_t")} pic={<Pin html={pinDiscHtml(1, 34)} />}>
              <P>{t("help611_ranks_b")}</P>
              <ul className="mt-2">
                {RANK_KEYS_611.map((key, i) => (
                  <li key={key} data-legend-rank-row="" className="flex min-w-0 items-center gap-2.5 py-1.5">
                    <span className="shrink-0"><RankPill611 rank={{ key, level: i + 1, pointsEarned: RANK_MINS_611[i], nextAt: null, nextKey: null }} mode={dark ? "dark" : "light"} /></span>
                    <span className="min-w-0 text-[13px] font-bold leading-snug" style={SUB}>{t("help612_rank_from").replace("{n}", fmtInt(RANK_MINS_611[i]))}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-3 font-display text-[14px] font-bold" style={INK}>{t("help612_earn_t")}</p>
              <P>{t("pp607_help_points_body")}</P>
              <p className="mt-3 font-display text-[14px] font-bold" style={INK}>{t("p1910_premium_t")}</p>
              <P>{t("p1910_premium_b")}</P>
              <p className="mt-3 flex items-center gap-2 font-display text-[14px] font-bold" style={INK}>{t("p1910_pins_t")}<span aria-hidden="true" className="inline-flex gap-1" data-legend-pins="" dangerouslySetInnerHTML={{ __html: `${pinDiscHtml(1, 20)}${pinDiscHtml(2, 20)}${pinDiscHtml(3, 20)}${pinDiscHtml("first", 20)}` }} /></p>
              <P>{t("p1910_pins_b")}</P>
              <Link href="/pawpoints-guide" className="mt-1 inline-flex min-h-[44px] items-center gap-1 text-[13.5px] font-bold underline-offset-2 hover:underline" style={{ color: "var(--h-accent)" }}>{t("ppg_link")}<AppIcon name="arrow-right" size={14} color="currentColor" /></Link>
            </Fold>
            <Fold id="pioneer" title={t("help607_pioneer_title")} pic={<Pin html={PIONEER} />}><P>{t("help607_pioneer_body")}</P></Fold>
          </Section>

          {/* ── 7. QUESTIONS ── */}
          <Section id="faq" title={t("h587_faq_title")}>
            {([[t("h587_q2"), t("priv2709_body")], [t("h587_q1"), h("a_friends")], ...(full ? [[t("h587_q4"), h("a_btn")]] : [])] as [string, string][]).map(([q, a]) => (
              <div key={q} className="mt-2.5 rounded-[20px] px-3.5 py-3 sm:px-4" style={CARD}>
                <h4 className="font-display text-[14.5px] font-bold leading-tight" style={INK}>{q}</h4>
                <p className="mt-1 text-[13.5px] leading-snug" style={SUB}>{a}</p>
              </div>
            ))}
          </Section>

          {!full && (
            <Link href="/signup" className="mt-6 flex min-h-[52px] w-full items-center justify-center rounded-[18px] px-5 text-center text-[15px] font-bold text-white transition hover:brightness-105" style={{ background: "linear-gradient(135deg,#F5551A,#E53715)" }}>{t("ppg_cta_signup")}</Link>
          )}
          <button
            type="button"
            onClick={onClose}
            className={`${full ? "mt-6 text-white" : "mt-2.5"} flex min-h-[52px] w-full items-center justify-center gap-2 rounded-[18px] px-5 text-[15px] font-bold transition hover:brightness-105`}
            style={full ? { background: "linear-gradient(135deg,#F5551A,#E53715)" } : { background: "var(--h-card)", color: "var(--h-accent)", boxShadow: "inset 0 0 0 1.5px var(--h-accent)" }}
          >
            <AppIcon name="check" size={18} color="currentColor" />
            {t("legend_close")}
          </button>
        </div>

        {/* Retour au sommaire, dès qu'on l'a dépassé. */}
        <button
          type="button"
          onClick={backToToc}
          tabIndex={showBack ? 0 : -1}
          aria-hidden={!showBack}
          aria-label={t("toc3009_back")}
          data-toc-back=""
          className={`absolute bottom-3 right-3 z-10 inline-flex h-[46px] min-w-[46px] items-center justify-center gap-1.5 rounded-full bg-[#210702] px-3 sm:px-4 text-[13px] font-bold text-white shadow-[0_10px_22px_-10px_rgba(33,7,2,0.9)] ring-2 ring-white transition-opacity duration-200 sm:right-5 ${showBack ? "opacity-100" : "pointer-events-none opacity-0"}`}
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 14l6-6 6 6" /></svg>
          <span className="hidden sm:inline">{t("toc3009_back")}</span>
        </button>
      </div>
    </div>
  );
}

export default PawMapLegendModal;
