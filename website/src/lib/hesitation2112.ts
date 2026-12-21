// 21/12/2026 (LEO, contrat BOB) — appels « Qu'est-ce qui vous retient ? » (GET/POST /owner-signals/hesitation).
// Jamais bloquant : 404 (ancien serveur), réseau, jeton absent → { ask:false } / rien. Aucun cookie.
import { API_BASE, getStoredToken } from "@/lib/api";

export type Hesitation2112Reason = "price" | "trust" | "dates" | "searching" | "dismissed";

export async function fetchHesitationAsk2112(postId: string, signal?: AbortSignal): Promise<boolean> {
  try {
    if (typeof window === "undefined" || !postId) return false;
    const token = getStoredToken();
    if (!token) return false;
    const r = await fetch(`${API_BASE}/owner-signals/hesitation?postId=${encodeURIComponent(postId)}`, {
      headers: { Authorization: `Bearer ${token}`, "X-App-Version": "web" },
      cache: "no-store",
      signal,
    });
    if (!r.ok) return false;
    const j = (await r.json().catch(() => null)) as { ask?: unknown } | null;
    return !!j && j.ask === true;
  } catch {
    return false;
  }
}

export function sendHesitation2112(postId: string, reason: Hesitation2112Reason): void {
  try {
    if (typeof window === "undefined" || !postId) return;
    const token = getStoredToken();
    if (!token) return;
    void fetch(`${API_BASE}/owner-signals/hesitation`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, "X-App-Version": "web" },
      body: JSON.stringify({ postId, reason }),
      keepalive: true,
    }).catch(() => {});
  } catch {
    /* jamais bloquant */
  }
}
