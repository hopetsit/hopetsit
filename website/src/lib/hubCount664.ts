// 664 (LEO, 13/12/2026) — nombre d'actions du profil actif, partagé entre « Réservations », le tableau de bord et le menu
// du téléphone. Écrit par les pages qui ont lu les dossiers ; relu tel quel ailleurs (aucune requête en plus).
import type { AuthUser } from "./api";

const KEY = "hps_actions_664";
export const ACTIONS_EVENT_664 = "hopetsit:actions-664";

export function saveActionCount664(u: Pick<AuthUser, "id" | "role">, n: number): void {
  try {
    const next = JSON.stringify({ who: `${u.role}:${u.id}`, n });
    if (window.sessionStorage.getItem(KEY) === next) return;
    window.sessionStorage.setItem(KEY, next);
    window.dispatchEvent(new Event(ACTIONS_EVENT_664));
  } catch { /* stockage refusé : pas de pastille hors de la page */ }
}

/** 0 tant que rien n'a été lu, ou si le profil a changé depuis. */
export function readActionCount664(u: Pick<AuthUser, "id" | "role"> | null): number {
  try {
    const v = JSON.parse(window.sessionStorage.getItem(KEY) || "null") as { who?: string; n?: number } | null;
    return u && v && v.who === `${u.role}:${u.id}` ? Math.max(0, Number(v.n) || 0) : 0;
  } catch { return 0; }
}
