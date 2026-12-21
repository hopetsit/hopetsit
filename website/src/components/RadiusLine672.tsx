// 672 (LEO, 21/12/2026 — Daniel : « fais le mieux, HD et simple ») — en tête de la liste des demandes d'un gardien ou
// d'un promeneur qui a CHOISI une distance dans son profil (le serveur renvoie `feedRadiusKm` et ne garde que les
// demandes dans ce rayon) : « Demandes à 20 km autour de toi · Changer ». Changer → le réglage de la distance du profil.
// Sans distance choisie : rien. Teintes du profil, aucun gris, aucun hook.
import Link from "@/components/SiteLink";
import { AppIcon } from "@/components/AppIcon";
import type { AuthRole } from "@/lib/api";
import { w672 } from "@/lib/i18n/web672";

const TONE: Record<AuthRole, { tint: string; ink: string; action: string }> = {
  owner: { tint: "#FFE5D6", ink: "#7A2306", action: "#C73210" },
  sitter: { tint: "#E3EDFF", ink: "#163F9F", action: "#204FC4" },
  walker: { tint: "#DDF7E7", ink: "#04552D", action: "#08753B" },
};

// Blanc rangé sous une clé « bg » : le mode sombre (dark1812/inline.js) le remplace par la carte sombre.
const PAPER = { bg: "#FFFFFF" };

export const RADIUS_ANCHOR_672 = "distance-672";

/** `onTint` : posée sur un fond déjà teinté du rôle (tableau de bord) → la ligne passe en blanc, « Changer » en teinte. */
export function RadiusLine672({ km, role, lang, className = "", onTint = false }: { km: number | null; role: AuthRole; lang: string; className?: string; onTint?: boolean }) {
  if (km == null || !(km > 0)) return null;
  const T = TONE[role] || TONE.sitter;
  const n = Math.round(km * 10) / 10;
  return (
    <div className={`flex min-h-[48px] items-center gap-2.5 rounded-[16px] py-1.5 pl-3 pr-1.5 ${className}`} style={{ background: onTint ? PAPER.bg : T.tint }} data-radius-672={n}>
      <AppIcon name="pin" size={18} color={T.action} className="shrink-0" />
      <p className="min-w-0 flex-1 text-[15px] font-bold leading-snug" style={{ color: T.ink }}>{w672(lang, "radius_line", { km: n.toLocaleString(lang) })}</p>
      <Link href={`/profile#${RADIUS_ANCHOR_672}`} className="inline-flex min-h-[40px] shrink-0 items-center gap-1 rounded-full px-3.5 text-[14.5px] font-extrabold focus-visible:outline focus-visible:outline-2" style={{ background: onTint ? T.tint : PAPER.bg, color: T.action, outlineColor: T.action }} data-radius-672-change="">
        {w672(lang, "radius_change")}<AppIcon name="arrow-right" size={14} color={T.action} />
      </Link>
    </div>
  );
}
