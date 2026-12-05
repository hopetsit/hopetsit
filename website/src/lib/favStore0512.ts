"use client";
// 05/12 (655, contrat CONTRAT_RETROUVER_655.md) — cœurs « Garder » partagés par la ligne du candidat, sa fiche, le profil
// et la carte : un seul magasin, un appui allume le cœur partout à la fois. Propriétaire seulement ; tout refus du serveur
// (401/403/404) éteint les cœurs sans rien casser. Le geste est optimiste et revient en arrière si le serveur refuse.
import { useSyncExternalStore } from "react";
import { addFavorite0512, getFavorites0512, getStoredUser, removeFavorite0512, ApiError } from "@/lib/api";
import { trackSiteEvent } from "@/components/SiteAnalytics";

export type FavState0512 = { status: "idle" | "loading" | "ready" | "off"; ids: Record<string, "sitter" | "walker">; busy: Record<string, boolean>; error: string | null };
let state: FavState0512 = { status: "idle", ids: {}, busy: {}, error: null };
const subs = new Set<() => void>();
const emit = () => { for (const f of subs) f(); };
const set = (p: Partial<FavState0512>) => { state = { ...state, ...p }; emit(); };

export function ownerViewer0512(): boolean {
  try {
    const active = typeof window !== "undefined" ? window.localStorage.getItem("hopetsit_role") : null;
    const u = getStoredUser();
    if (!u) return false;
    return (active || u.role) === "owner";
  } catch { return false; }
}

export function loadFavs0512(force = false): void {
  if (!force && state.status !== "idle") return;
  if (!ownerViewer0512()) { set({ status: "off" }); return; }
  set({ status: "loading" });
  getFavorites0512(false)
    .then((list) => set({ status: "ready", ids: Object.fromEntries(list.map((e) => [e.providerId, e.providerRole])), error: null }))
    .catch(() => set({ status: "off" }));
}

/** Allume / éteint le cœur. Renvoie true si le serveur a accepté. */
export async function toggleFav0512(id: string, role: "sitter" | "walker", where: string): Promise<boolean> {
  if (!id || state.busy[id]) return false;
  const had = !!state.ids[id];
  const next = { ...state.ids };
  if (had) delete next[id]; else next[id] = role;
  set({ ids: next, busy: { ...state.busy, [id]: true }, error: null });
  try {
    if (had) await removeFavorite0512(id); else await addFavorite0512(id, role);
    trackSiteEvent("cta_click", { label: `${had ? "cand_favori_retire" : "cand_favori_ajoute"}_${where}`.slice(0, 40) });
    const b = { ...state.busy }; delete b[id];
    set({ busy: b });
    return true;
  } catch (e) {
    const back = { ...state.ids };
    if (had) back[id] = role; else delete back[id];
    const b = { ...state.busy }; delete b[id];
    const off = e instanceof ApiError && (e.status === 401 || e.status === 403);
    set({ ids: back, busy: b, error: id, ...(off ? { status: "off" as const } : {}) });
    return false;
  }
}

const getSnap = () => state;
const getServer = () => state;
export function useFavs0512(): FavState0512 {
  return useSyncExternalStore((cb) => { subs.add(cb); return () => { subs.delete(cb); }; }, getSnap, getServer);
}
/** Pour les tests. */
export function __resetFavs0512(): void { state = { status: "idle", ids: {}, busy: {}, error: null }; emit(); }
