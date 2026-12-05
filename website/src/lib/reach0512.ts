// 05/12/2026 (LEO, audit premium P1 n°5) — « 12 personnes prévenues · 2 candidats » sur la carte d'une demande.
// Champ serveur de BOB sur chaque demande de GET /posts/my (propriétaire) :
//   reach0512: { notified, candidates, pending }
// Absent (ancien serveur, panne) ou illisible → null : la page n'écrit RIEN (jamais « 0 prévenu » inventé).
export type Reach0512 = { notified: number; candidates: number; pending: number };

const count = (v: unknown): number | null => {
  const n = Number(v);
  return typeof v === "number" || (typeof v === "string" && v.trim() !== "") ? (Number.isFinite(n) && n >= 0 ? Math.floor(n) : null) : null;
};

export function parseReach0512(post: unknown): Reach0512 | null {
  const r = post && typeof post === "object" ? (post as { reach0512?: unknown }).reach0512 : null;
  if (!r || typeof r !== "object") return null;
  const o = r as Record<string, unknown>;
  const notified = count(o.notified);
  if (notified == null) return null;
  const candidates = count(o.candidates) ?? 0;
  const pending = count(o.pending) ?? 0;
  return { notified, candidates, pending };
}
