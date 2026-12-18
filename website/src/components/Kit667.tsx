// 17/12/2026 (LEO) — LES BRIQUES DU NOUVEAU DESIGN, aux mêmes mesures que l'app (frontend/lib/utils/design667.dart, pack de
// Daniel du 16/12). Présentation seule : les textes sont passés par la page (déjà traduits), aucune logique ici.
import type { ReactNode } from "react";
import Link from "@/components/SiteLink";
import { AppIcon, type AppIconName } from "@/components/AppIcon";

export type Tone667 = "owner" | "sitter" | "walker" | "follow" | "spot";
export type RexPose667 = "heart" | "house" | "leash" | "gps" | "map" | "happy" | "gardien" | "promeneur" | "proprietaire-garde" | "proprietaire-promenade";
/** La pose d'un rôle, comme dans l'app : propriétaire = cœur, gardien = maison, promeneur = laisse. */
export const rexOf667 = (role?: string | null): RexPose667 => (role === "sitter" ? "house" : role === "walker" ? "leash" : "heart");

/** Rex, décoratif (caché aux lecteurs d'écran), jamais déformé. */
export function Rex667({ pose, size = 96, className = "", eager = false }: { pose: RexPose667; size?: number; className?: string; eager?: boolean }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={`/rex/rex-${pose}.webp`} alt="" aria-hidden="true" width={size} height={size} loading={eager ? "eager" : "lazy"} decoding="async" draggable={false} className={`select-none object-contain ${className}`} />;
}

/** Carte d'accueil teintée : sur-titre, titre, une ligne, Rex à droite. `as` = niveau de titre (h1 en tête de page). */
export function Hero667({ eyebrow, title, sub, rex, tone, as: H = "h1", children, eager = true, className = "" }: {
  eyebrow?: ReactNode; title: ReactNode; sub?: ReactNode; rex: RexPose667; tone?: Tone667; as?: "h1" | "h2" | "p"; children?: ReactNode; eager?: boolean; className?: string;
}) {
  return (
    <div className={`k667-hero ${tone ? `k-${tone}` : ""} ${className}`}>
      <div className="k667-hero-txt">
        {eyebrow && <p className="k667-eyebrow">{eyebrow}</p>}
        <H className={H === "p" ? "k667-hero-title" : undefined}>{title}</H>
        {sub && <p className="k667-hero-sub">{sub}</p>}
        {children}
      </div>
      <Rex667 pose={rex} size={136} eager={eager} />
    </div>
  );
}

/** Ligne à icône : lien ou bouton, titre, précision, valeur à droite, flèche. 64 px, toute la ligne est cliquable. */
export function Row667({ icon, title, sub, href, onClick, right, tone, className = "", chevron = true, data }: {
  icon?: AppIconName; title: ReactNode; sub?: ReactNode; href?: string; onClick?: () => void; right?: ReactNode; tone?: Tone667; className?: string; chevron?: boolean; data?: Record<string, string>;
}) {
  const cls = `k667-row ${tone ? `k-${tone}` : ""} ${className}`;
  const body = (
    <>
      {icon && <span className="k667-tile" aria-hidden="true"><AppIcon name={icon} size={21} color="currentColor" /></span>}
      <span className="min-w-0 flex-1">
        <b className="block text-[15.5px] leading-snug">{title}</b>
        {sub && <span className="mt-0.5 block text-[14px] leading-snug text-ink-muted">{sub}</span>}
      </span>
      {right && <span className="k667-price shrink-0 text-[15px]">{right}</span>}
      {chevron && (href || onClick) && <span className="k667-chevron" aria-hidden="true" />}
    </>
  );
  if (href) return <Link href={href} className={cls} {...data}>{body}</Link>;
  if (onClick) return <button type="button" onClick={onClick} className={cls} {...data}>{body}</button>;
  return <div className={cls} {...data}>{body}</div>;
}

/** Écran vide : Rex, une phrase, l'étape possible. */
export function Empty667({ rex, title, sub, children }: { rex: RexPose667; title: ReactNode; sub?: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-4 py-10 text-center" data-vide-667="">
      <Rex667 pose={rex} size={132} />
      <p className="mt-4 font-display text-[20px] leading-snug text-ink">{title}</p>
      {sub && <p className="mt-1.5 max-w-md text-[15px] leading-relaxed text-ink-muted">{sub}</p>}
      {children && <div className="mt-5 w-full max-w-sm">{children}</div>}
    </div>
  );
}

/** Attente : des blocs teintés à la taille de ce qui arrive (la page ne saute pas), jamais une ligne « Chargement… » seule. */
export function Skeleton667({ blocks, label, className = "" }: { blocks: number[]; label: string; className?: string }) {
  return (
    <div className={`space-y-3 ${className}`} role="status" aria-busy="true" aria-label={label} data-attente-667="">
      {blocks.map((h, i) => <div key={i} className="animate-pulse rounded-[28px] bg-tint" style={{ height: h, animationDelay: `${i * 90}ms` }} />)}
    </div>
  );
}
