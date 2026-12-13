// 664 (LEO, 13/12/2026 — cahier de Daniel, §3 : « Autour de chez moi » affichait des profils de Paris depuis Alhama de
// Murcia) — LA ZONE DE RECHERCHE DU SITE. Mêmes règles que l'app (frontend/lib/services/search_zone664.dart) :
//   · ordre du point de départ : ville choisie maintenant → position de l'appareil → dernière ville choisie → ville du
//     profil ; rien de tout ça = on DEMANDE la ville, jamais un repli sur Paris ;
//   · la ville choisie est gardée par compte ET par profil ;
//   · une réponse qui arrive après un changement de zone, de rayon ou de profil est ignorée (RequestGuard664).
// Pur sauf la lecture / écriture du stockage. Testé par scripts/test-notif664.mjs.
export type ZoneSource664 = "picked" | "phone" | "lastPicked" | "profile";
export type Zone664 = { lat: number; lng: number; label: string; source: ZoneSource664 };

export const RADII_664 = [10, 25, 50, 100, 250] as const;
export const DEFAULT_RADIUS_664 = 50;

/** Coordonnées utilisables : dans les bornes, et pas le point (0, 0). */
export function validPoint664(lat: unknown, lng: unknown): boolean {
  const a = Number(lat), b = Number(lng);
  if (lat == null || lng == null || !Number.isFinite(a) || !Number.isFinite(b)) return false;
  if (a < -90 || a > 90 || b < -180 || b > 180) return false;
  return !(Math.abs(a) < 0.01 && Math.abs(b) < 0.01);
}
export function pickZone664(o: { picked?: Zone664 | null; phone?: Zone664 | null; lastPicked?: Zone664 | null; profile?: Zone664 | null }): Zone664 | null {
  for (const z of [o.picked, o.phone, o.lastPicked, o.profile]) if (z && validPoint664(z.lat, z.lng)) return z;
  return null;
}
/** Zoom de la carte qui montre à peu près le rayon de la liste (même formule que l'app). */
export function zoomForRadius664(km: number): number {
  const r = Number.isFinite(km) && km > 0 ? km : DEFAULT_RADIUS_664;
  return Math.min(14, Math.max(4, 14.3 - Math.log2(r)));
}
/** Ville enregistrée sur le profil actif (GET /users/me/profile) ; null si elle n'a pas de position. */
export function zoneOfProfile664(p: unknown): Zone664 | null {
  const o = (p || {}) as { city?: string; location?: { city?: string; lat?: number; lng?: number; coordinates?: number[] | null } | null };
  const c = o.location?.coordinates;
  const lng = Array.isArray(c) && c.length >= 2 ? c[0] : o.location?.lng;
  const lat = Array.isArray(c) && c.length >= 2 ? c[1] : o.location?.lat;
  if (!validPoint664(lat, lng)) return null;
  return { lat: Number(lat), lng: Number(lng), label: String(o.location?.city || o.city || "").trim(), source: "profile" };
}

// ───────────── mémoire (par compte et par profil) ─────────────
const KEY = "hps_search_zone_664";
type Saved = { lat: number; lng: number; label: string; km?: number };
type Who = { id: string; role: string } | null | undefined;
const keyOf = (u: Who) => (u ? `${u.id}|${u.role}` : "");
const all = (s: Storage): Record<string, Partial<Saved>> => { try { const v = JSON.parse(s.getItem(KEY) || "{}"); return v && typeof v === "object" ? v : {}; } catch { return {}; } };
function put(s: Storage, k: string, v: Partial<Saved> | null) {
  const a = all(s);
  if (v) a[k] = { ...a[k], ...v }; else if (a[k]) a[k] = { km: a[k].km };
  s.setItem(KEY, JSON.stringify(a));
}
/** « picked » = choisie pendant cette visite (prime sur le GPS) ; « lastPicked » = choisie un jour sur ce navigateur. */
export function readZones664(u: Who): { picked: Zone664 | null; lastPicked: Zone664 | null; km: number } {
  const out = { picked: null as Zone664 | null, lastPicked: null as Zone664 | null, km: DEFAULT_RADIUS_664 };
  const k = keyOf(u);
  if (!k) return out;
  const z = (v: Partial<Saved> | undefined, source: ZoneSource664): Zone664 | null => (v && validPoint664(v.lat, v.lng) ? { lat: Number(v.lat), lng: Number(v.lng), label: String(v.label || ""), source } : null);
  try { out.picked = z(all(window.sessionStorage)[k], "picked"); } catch { /* refusé */ }
  try { const l = all(window.localStorage)[k]; out.lastPicked = z(l, "lastPicked"); if (RADII_664.includes(Number(l?.km) as (typeof RADII_664)[number])) out.km = Number(l?.km); } catch { /* refusé */ }
  return out;
}
export function savePickedZone664(u: Who, z: { lat: number; lng: number; label: string }): void {
  const k = keyOf(u);
  if (!k || !validPoint664(z.lat, z.lng)) return;
  const v = { lat: z.lat, lng: z.lng, label: z.label.trim() };
  try { put(window.sessionStorage, k, v); } catch { /* la ville vaut pour cette page */ }
  try { put(window.localStorage, k, v); } catch { /* idem */ }
}
/** « Utiliser ma position » : la ville choisie n'est plus retenue. */
export function clearPickedZone664(u: Who): void {
  const k = keyOf(u);
  if (!k) return;
  try { put(window.sessionStorage, k, null); } catch { /* */ }
  try { put(window.localStorage, k, null); } catch { /* */ }
}
export function saveRadius664(u: Who, km: number): void {
  const k = keyOf(u);
  if (k) try { put(window.localStorage, k, { km }); } catch { /* */ }
}

/** Numéro de recherche : `start()` avant l'appel, `isCurrent(n)` avant d'afficher. */
export class RequestGuard664 {
  private n = 0;
  start(): number { this.n += 1; return this.n; }
  isCurrent(n: number): boolean { return n === this.n; }
  /** Changement de profil ou fermeture : tout ce qui est en route est périmé. */
  invalidate(): void { this.n += 1; }
}
