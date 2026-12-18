"use client";

// 18/12/2026 (NAV, refonte 668) — pièces communes de l'en-tête : lien de menu (pastille d'icône teintée + libellé),
// panneau, pastille de compteur. Zéro gris : crème #fff7f0, brun #2b1712 / #704136, teintes des rôles.
import Link from "@/components/SiteLink";
import { AppIcon } from "@/components/AppIcon";
import { stayOnForm1011 } from "@/components/nav668/stayOnForm668";
import type { Item668 } from "./model668";
import { C668 } from "./model668";

/** Teinte pâle (pleine, jamais une couleur à faible opacité) associée à chaque couleur d'icône. */
export function tint668(color: string): string {
  switch (color) {
    case C668.sitter: return C668.sky;
    case C668.walker: return C668.mint;
    case C668.pink: return "#ffe3ec";
    default: return C668.peach;
  }
}

/** Panneau des menus déroulants. */
export const POP_668 = "rounded-[22px] bg-white p-2 text-left shadow-[0_18px_44px_-14px_rgba(112,65,54,0.42)] ring-1 ring-[#ffe1cc]";

/** Pastille de compteur (rose foncé : contraste 5,2:1 avec le blanc). */
export function Count668({ n, className = "" }: { n: number; className?: string }) {
  if (!(n > 0)) return null;
  return (
    <span aria-hidden="true" className={`inline-grid h-5 min-w-5 place-items-center rounded-full bg-[#d01e5a] px-1.5 text-[11px] font-extrabold leading-none text-white ${className}`}>
      {n > 99 ? "99+" : n}
    </span>
  );
}

export function Disc668({ icon, color, size = 34 }: { icon: Item668["icon"]; color: string; size?: number }) {
  return (
    <span className="grid shrink-0 place-items-center rounded-full" style={{ width: size, height: size, background: tint668(color) }} aria-hidden="true">
      <AppIcon name={icon} size={Math.round(size * 0.55)} color={color} />
    </span>
  );
}

/** Lien d'un menu (déroulant ou tiroir). */
export function MenuLink668({ item, current, onPick, badge, text }: { item: Item668; current: boolean; onPick?: () => void; badge?: number; text?: string }) {
  return (
    <Link
      href={item.href}
      onClick={(e) => { if (item.stayOnForm) stayOnForm1011(e); onPick?.(); }}
      aria-current={current ? "page" : undefined}
      data-nav668={item.key}
      className={`flex min-h-[48px] items-center gap-3 rounded-[16px] px-2.5 py-2 text-[15px] font-bold leading-snug transition-colors duration-100 motion-reduce:transition-none ${
        current ? "bg-[#ffeadc] text-[#a82e06]" : "text-[#2b1712] hover:bg-[#fff1e6] focus-visible:bg-[#fff1e6]"
      }`}
    >
      <Disc668 icon={item.icon} color={item.color} />
      <span className="min-w-0 flex-1">
        <span className="block font-display font-semibold">{item.label}</span>
        {text && <span className="mt-0.5 block text-[13px] font-semibold leading-snug text-[#704136]">{text}</span>}
      </span>
      {badge ? <Count668 n={badge} /> : null}
    </Link>
  );
}
