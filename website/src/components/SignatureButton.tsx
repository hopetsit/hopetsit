"use client";

// 25/09/2026 — LOT D : le bouton « signature HoPetSit » du SITE, jumeau du
// kit de l'app (`frontend/lib/widgets/paw_button_kit.dart`, NORME_DESIGN.md,
// validée par Daniel le 23/09) :
//   · principal (17/12, nouveau design de l'app) : couleur d'action du rôle À PLAT, icône au trait, texte blanc Poppins,
//     50 px, rayon 24, LE PRIX DANS LE BOUTON (« Réserver Léa · 25 € ») ;
//   · secondaire : fond teinté du rôle, sans contour ;
//   · lien : texte couleur du rôle, sans cadre ;
//   · produit : PawFollow violet, PawBoost turquoise, Premium noir + texte or.
// Signature au toucher : une EMPREINTE DE PATTE s'imprime là où on clique
// (`.hps-pawprint`, globals.css), enfoncement à 0,97. Reflet qui passe toutes
// les 6 s sur les boutons qui rapportent (`earns`). Désactivé = teinte PÂLE
// ET PLEINE du rôle, jamais gris ; chargement = petit rond DANS le bouton,
// libellé conservé. ⛔ Le libellé n'est JAMAIS coupé : il passe sur 2 lignes.
// `prefers-reduced-motion` → tout fixe. Habillage seul : l'action est celle
// passée par la page.

import Link from "@/components/SiteLink";
import { useState, type MouseEvent, type ReactNode } from "react";
import { AppIcon, type AppIconName } from "@/components/AppIcon";

export type SignatureTone = "owner" | "sitter" | "walker" | "follow" | "boost" | "premium" | "danger";
export type SignatureKind = "primary" | "secondary" | "link";

const TONES: Record<SignatureTone, { a: string; b: string; ink: string; pale: string; text?: string }> = {
  owner:   { a: "#C73210", b: "#C73210", ink: "#A82E06", pale: "#FFE5D6" },
  sitter:  { a: "#204FC4", b: "#204FC4", ink: "#1A47C2", pale: "#E3EDFF" },
  walker:  { a: "#08753B", b: "#08753B", ink: "#05652B", pale: "#DDF7E7" },
  follow:  { a: "#C21A55", b: "#C21A55", ink: "#A01A49", pale: "#FFE0EA" },
  boost:   { a: "#2B6AFD", b: "#1B50CC", ink: "#143FA6", pale: "#E2ECFF" },
  premium: { a: "#210702", b: "#210702", ink: "#FFB83F", pale: "#FFEBC6", text: "#FFCB70" },
  danger:  { a: "#E63131", b: "#C22323", ink: "#A31B1B", pale: "#FFE0DC" },
};

export type SignatureButtonProps = {
  label: string;
  icon?: AppIconName;
  price?: string;
  tone?: SignatureTone;
  kind?: SignatureKind;
  href?: string;
  onClick?: (e: MouseEvent<HTMLElement>) => void | Promise<void>;
  disabled?: boolean;
  disabledReason?: string;
  loading?: boolean;
  earns?: boolean;
  type?: "button" | "submit";
  className?: string;
  children?: ReactNode;
  ariaLabel?: string;
};

type Print = { id: number; x: number; y: number };

export function SignatureButton({
  label, icon, price, tone = "owner", kind = "primary", href, onClick, disabled, disabledReason,
  loading, type = "button", className = "", children, ariaLabel,
}: SignatureButtonProps) {
  const [prints, setPrints] = useState<Print[]>([]);
  const [busy, setBusy] = useState(false);
  const [hint, setHint] = useState<string | null>(null);
  const t = TONES[tone];
  // 06/12 (ZOE) — espace insécable avant « · » : sur un bouton étroit (de, 375 px), la 2e ligne ne commence plus par « · ».
  const text = price ? `${label}\u00a0· ${price}` : label;
  const isBusy = Boolean(loading) || busy;
  const inactive = Boolean(disabled) || isBusy;
  const primary = kind === "primary";

  const handle = async (e: MouseEvent<HTMLElement>) => {
    if (disabled) {
      e.preventDefault();
      if (disabledReason) { setHint(disabledReason); setTimeout(() => setHint(null), 2500); }
      return;
    }
    if (isBusy) { e.preventDefault(); return; }
    const reduce = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (!reduce) {
      const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
      const id = Date.now() + Math.random();
      setPrints((p) => [...p, { id, x: e.clientX - r.left, y: e.clientY - r.top }]);
      setTimeout(() => setPrints((p) => p.filter((q) => q.id !== id)), 600);
    }
    if (onClick) {
      const res = onClick(e);
      if (res && typeof (res as Promise<void>).then === "function") {
        setBusy(true);
        try { await res; } finally { setBusy(false); }
      }
    }
  };

  const height = kind === "link" ? "min-h-[44px]" : primary ? "min-h-[50px]" : "min-h-[46px]";
  const radius = "rounded-[24px]";
  const style: Record<string, string> = primary
    ? disabled
      ? { background: t.pale, color: t.ink, boxShadow: "none" }
      : { background: t.a, color: t.text || "#FFFFFF" }
    : kind === "secondary"
      ? disabled
        ? { background: t.pale, color: t.ink }
        // 667 — NORME_DESIGN, « Secondaire » : fond blanc cerclé de la couleur du rôle (teinté, il avait l'air éteint).
        : { background: "#FFFFFF", color: t.ink, boxShadow: `inset 0 0 0 1.5px ${t.a}`, "--pale667": t.pale }
      : { background: "transparent", color: t.ink };

  // 667 — nouveau design : l'icône au trait, sans disque, de la couleur du texte (chargement : petit rond à la même place).
  const ink = primary && !disabled ? (t.text || "#FFFFFF") : t.ink;
  const disc = isBusy ? (
    <span className="hps-spin block h-5 w-5 shrink-0 rounded-full border-2 border-current border-t-transparent" style={{ color: ink }} aria-hidden="true" />
  ) : icon ? (
    <AppIcon name={icon} size={primary ? 20 : 18} color={ink} />
  ) : null;

  const inner = (
    <>
      {disc}
      <span className="hps-btn-label relative min-w-0 text-center font-display font-bold leading-[1.15]" style={{ fontSize: primary ? 16 : 15 }}>
        {children ?? text}
      </span>
      {prints.map((p) => (
        <span key={p.id} className="hps-pawprint" style={{ left: p.x, top: p.y, background: primary ? "#FFFFFF" : t.a }} aria-hidden="true" />
      ))}
      {hint && <span className="hps-btn-hint" role="status">{hint}</span>}
    </>
  );

  const cls = `hps-btn relative inline-flex w-full items-center justify-center gap-2.5 overflow-hidden px-3.5 ${height} ${radius} select-none transition-transform active:scale-[0.97] ${kind === "link" ? "!px-1.5" : ""} ${inactive ? "cursor-default" : "cursor-pointer"} ${className}`;

  const pale667 = primary && !disabled ? {} : { "data-pale667": kind === "secondary" && !disabled ? "cercle" : "" }; // survol : teinte, jamais assombri

  if (href && !disabled && !isBusy) {
    return (
      <Link href={href} className={cls} style={style} onClick={handle} aria-label={ariaLabel || text} role="button" {...pale667}>
        {inner}
      </Link>
    );
  }
  return (
    <button type={type} className={cls} style={style} onClick={handle} aria-disabled={inactive} aria-label={ariaLabel || text} {...pale667}>
      {inner}
    </button>
  );
}

export default SignatureButton;
