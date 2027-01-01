// 05/12/2026 (LEO, audit premium P1 n°2 et #26) — liste des demandes vue par un gardien / promeneur.

import type { LatLng } from "@/lib/cand3110";
import { spanYears676 } from "@/lib/fmt667";

/** Une seule forme de date sur l'écran : « 15 déc. → 18 janv. » ; l'année seulement si ce n'est pas l'année en cours, et une seule fois.
 *  Même jour → une seule date. Date illisible → ignorée. */
export function dateSpan0512(start?: string | null, end?: string | null, locale = "fr-FR", now: Date = new Date(), dayOnly?: boolean | null): string {
  // 667 (17/12) — une date « jour seul » est enregistrée à minuit UTC : lue à Dallas, « 24 déc. » s'affichait « Dec 23 ».
  // On lit alors le jour UTC (le jour choisi) ; une vraie heure garde le fuseau du navigateur. Minuit UTC est aussi
  // 18 h à Dallas : « jour seul » seulement si le serveur le dit, ou si TOUTES les dates données tombent à minuit UTC.
  const midnight = (v?: string | null) => { if (!v) return true; const d = new Date(v); return d.getUTCHours() === 0 && d.getUTCMinutes() === 0 && d.getUTCSeconds() === 0; };
  const dayish = dayOnly === false ? false : midnight(start) && midnight(end);
  const parse = (v?: string | null): { key: string; y: number; show: (withYear: boolean) => string } | null => {
    if (!v) return null;
    const d = new Date(v);
    if (!Number.isFinite(d.getTime())) return null;
    const utc = dayish;
    const y = utc ? d.getUTCFullYear() : d.getFullYear();
    return {
      key: utc ? d.toISOString().slice(0, 10) : `${y}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`, y,
      show: (withYear) => {
        try { return d.toLocaleDateString(locale, { day: "numeric", month: "short", ...(withYear ? { year: "numeric" } : {}), ...(utc ? { timeZone: "UTC" } : {}) }); } catch { return d.toISOString().slice(0, 10); }
      },
    };
  };
  const a = parse(start);
  const b = parse(end);
  const far = (x: { y: number }) => x.y !== now.getFullYear();
  if (a && b) {
    const y = far(a) || far(b);
    if (a.key === b.key) return a.show(y);
    const [ya, yb] = spanYears676(a.y, b.y, locale, now); // 676 — une autre année ne s'écrit qu'une fois
    return `${a.show(ya)} → ${b.show(yb)}`;
  }
  const one = a || b;
  return one ? one.show(far(one)) : "";
}

/** Du plus proche au plus loin ; distance inconnue à la fin ; ordre du serveur conservé à égalité. */
export function sortByKm0512<T>(list: T[], kmOf: (x: T) => number | null): T[] {
  return list
    .map((x, i) => ({ x, i, k: kmOf(x) }))
    .sort((p, q) => {
      const pk = p.k == null || !Number.isFinite(p.k) ? Infinity : p.k;
      const qk = q.k == null || !Number.isFinite(q.k) ? Infinity : q.k;
      return pk === qk ? p.i - q.i : pk - qk;
    })
    .map((o) => o.x);
}

/** Position du prestataire connecté lue dans son profil (/users/me/profile) : GeoJSON [lng, lat] ou lat/lng. */
export function viewerPoint0512(profile: unknown): LatLng | null {
  const p = profile && typeof profile === "object" ? (profile as Record<string, unknown>) : null;
  const loc = p && p.location && typeof p.location === "object" ? (p.location as Record<string, unknown>) : null;
  if (!loc) return null;
  const c = loc.coordinates;
  if (Array.isArray(c) && c.length >= 2) {
    const lng = Number(c[0]);
    const lat = Number(c[1]);
    if (Number.isFinite(lat) && Number.isFinite(lng) && !(lat === 0 && lng === 0) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180) return { lat, lng };
  }
  const lat = Number(loc.lat);
  const lng = Number(loc.lng);
  if (Number.isFinite(lat) && Number.isFinite(lng) && !(lat === 0 && lng === 0) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180) return { lat, lng };
  return null;
}
