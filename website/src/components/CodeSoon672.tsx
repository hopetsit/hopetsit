// 672 (LEO, 21/12/2026 — même bloc que l'app, `code_soon672.dart` de PAM ; Daniel : « un design plus joli et qui soit
// au-dessus ») — « Code disponible demain dès 9 h » : bandeau au dégradé du rôle (propriétaire orange, gardien bleu,
// promeneur vert), case de clé en verre, petit titre « CODE DE REMISE », la phrase de toujours (codeOpens664) en blanc,
// grande clé pâle en filigrane. Départ du dégradé un peu plus sombre que l'app : texte blanc lisible (contraste ≥ 3,4,
// contrôle du mode sombre du 21/12). Posé EN HAUT de la fiche, des cartes de Réservations et de la carte « À suivre ».
// Habillage seulement : la phrase et ses règles de date ne changent pas. Aucun gris, aucun hook.
import type { AuthRole } from "@/lib/api";
import { w672 } from "@/lib/i18n/web672";

const GRAD: Record<AuthRole, { from: string; to: string; shadow: string }> = {
  owner: { from: "#E5531A", to: "#B92A0C", shadow: "199, 50, 16" },
  sitter: { from: "#3F78F5", to: "#1A47C2", shadow: "31, 85, 224" },
  walker: { from: "#0E9445", to: "#05652B", shadow: "6, 111, 49" },
};

function Key({ size, color = "#fff" }: { size: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" fill="none">
      <circle cx="8" cy="15" r="4.6" stroke={color} strokeWidth="2.4" />
      <path d="M11.4 11.6 20 3m-3.2 3.2 2.6 2.6M14.3 8.7l2.2 2.2" stroke={color} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function CodeSoon672({ text, role, lang, compact = false, className = "" }: { text: string; role: AuthRole; lang: string; compact?: boolean; className?: string }) {
  if (!text.trim()) return null;
  const g = GRAD[role] || GRAD.owner;
  const eyebrow = w672(lang, "code_eyebrow");
  return (
    <div
      role="status"
      aria-label={`${eyebrow}. ${text}`}
      className={`relative overflow-hidden ${compact ? "rounded-[20px]" : "rounded-[24px]"} ${className}`}
      style={{ backgroundImage: `linear-gradient(135deg, ${g.from} 0%, ${g.to} 100%)`, boxShadow: `0 12px 26px -14px rgba(${g.shadow}, .55)` }}
      data-code-soon-672={role}
    >
      {/* Filigrane : une grande clé très pâle, à moitié sortie du bandeau. */}
      <span className="pointer-events-none absolute -right-3 -bottom-7 rotate-[-28deg] opacity-[.16]" aria-hidden="true"><Key size={compact ? 84 : 104} /></span>
      <div className={`relative flex items-center ${compact ? "gap-3 px-3 py-2.5" : "gap-3.5 px-3.5 py-3.5"}`}>
        <span
          className={`grid shrink-0 place-items-center ${compact ? "h-[38px] w-[38px] rounded-[13px]" : "h-[46px] w-[46px] rounded-[15px]"}`}
          style={{ backgroundColor: "rgba(255,255,255,.22)", boxShadow: "inset 0 0 0 1px rgba(255,255,255,.40)" }}
          aria-hidden="true"
        >
          <Key size={compact ? 20 : 24} />
        </span>
        <span className="min-w-0 flex-1" aria-hidden="true">
          <span className={`block truncate font-bold uppercase leading-tight tracking-[0.07em] ${compact ? "text-[10.5px]" : "text-[11.5px]"}`} style={{ color: "#fff" }}>{eyebrow}</span>
          <span className={`mt-0.5 block font-display font-bold leading-snug tracking-[-0.01em] ${compact ? "text-[15px]" : "text-[17px]"}`} style={{ color: "#fff" }} data-code-soon-672-text="">{text}</span>
        </span>
      </div>
    </div>
  );
}
