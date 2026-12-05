"use client";

// 05/12/2026 (LEO, chantier BOB validé par Daniel) — carte des candidats en haut de /application/<id> :
// « voir tout le monde d'un coup, avec la distance et le prix, comme on choisit un logement sur une carte ».
// Leaflet + tuiles OpenStreetMap (comme MiniMapPick3110 et la PawMap du site). Chargée en `dynamic(ssr:false)`
// par OwnerCandidatesPay3110, derrière une limite d'erreur : une carte en panne ne casse jamais la page de paiement.
// Vie privée : JAMAIS la position exacte du gardien — chaque pastille est décalée de 150 à 300 m (décalage
// déterministe dérivé de l'id de candidature, donc stable d'une visite à l'autre) et le zoom est bloqué à 14.

import { useEffect, useMemo } from "react";
import { MapContainer, Marker, TileLayer, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

export type CandPin0512 = {
  id: string;
  lat: number;
  lng: number;
  label: string;
  ariaLabel: string;
  role: "sitter" | "walker";
  active: boolean;
  /** 05/12 (655) — préféré du propriétaire : petit cœur sur la pastille. */
  fav?: boolean;
};
const HEART_0512 = (fill: string) => `<svg width="12" height="12" viewBox="0 0 24 24" aria-hidden="true" style="flex:none;margin-right:4px"><path d="M12 19.6s-7.5-4.4-7.5-9.9A4.2 4.2 0 0 1 12 7.2a4.2 4.2 0 0 1 7.5 2.5c0 5.5-7.5 9.9-7.5 9.9z" fill="${fill}"/></svg>`;

export const MAX_ZOOM_0512 = 14;

const ROLE_COLOR: Record<CandPin0512["role"], string> = { sitter: "#2563EB", walker: "#16A34A" };

/** Hachage FNV-1a 32 bits : même id → même décalage. */
function hash0512(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

/** Décale un point de 150 à 300 m dans une direction dérivée de `seed` (jamais la position exacte). */
export function fuzz0512(lat: number, lng: number, seed: string): { lat: number; lng: number } {
  const h = hash0512(seed);
  const angle = ((h & 0xffff) / 0x10000) * 2 * Math.PI;
  const meters = 150 + ((h >>> 16) / 0x10000) * 150;
  const dLat = (meters * Math.cos(angle)) / 111320;
  const dLng = (meters * Math.sin(angle)) / (111320 * Math.max(0.2, Math.cos((lat * Math.PI) / 180)));
  return { lat: lat + dLat, lng: lng + dLng };
}

function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] as string));
}

const HOME_SVG = `<svg width="38" height="38" viewBox="0 0 38 38" xmlns="http://www.w3.org/2000/svg"><circle cx="19" cy="19" r="17" fill="#C92A12" stroke="#fff" stroke-width="3"/><path d="M11 18.5 19 11.5l8 7V27a1 1 0 0 1-1 1h-4.5v-5.5h-5V28H12a1 1 0 0 1-1-1z" fill="#fff"/></svg>`;

function FitAll({ points }: { points: [number, number][] }) {
  const map = useMap();
  const key = points.map((p) => p.join(",")).join("|");
  useEffect(() => {
    if (!points.length) return;
    try {
      if (points.length === 1) map.setView(points[0], MAX_ZOOM_0512);
      else map.fitBounds(L.latLngBounds(points), { padding: [34, 34], maxZoom: MAX_ZOOM_0512 });
    } catch { /* carte démontée */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, map]);
  return null;
}

/**
 * Pastilles qui se chevauchent (candidats proches les uns des autres, ou de la maison) : après chaque zoom /
 * déplacement, on écarte les étiquettes à l'écran (décalage vertical en pixels, jamais la position sur la carte),
 * la maison restant un obstacle fixe. Sans effet sur les données ; en cas d'erreur, les pastilles restent en place.
 */
function Declutter({ dep }: { dep: string }) {
  const map = useMap();
  useEffect(() => {
    const run = () => {
      try {
        const box = map.getContainer();
        const base = box.getBoundingClientRect();
        const placed: { x: number; y: number; w: number; h: number }[] = [];
        const home = box.querySelector<HTMLElement>(".hps-cand-home-0512");
        if (home) {
          const r = home.getBoundingClientRect();
          placed.push({ x: r.left - base.left, y: r.top - base.top, w: r.width, h: r.height });
        }
        const pins = Array.from(box.querySelectorAll<HTMLElement>("[data-cand-pin-0512]"));
        // Les pastilles actives d'abord : elles gardent leur place exacte.
        pins.sort((a, b) => Number(b.dataset.active === "1") - Number(a.dataset.active === "1"));
        const W = base.width;
        const H = base.height;
        for (const el of pins) {
          el.style.marginTop = "0px";
          el.style.marginLeft = "0px";
          const r = el.getBoundingClientRect();
          const w = r.width + 4;
          const h = r.height + 4;
          const x0 = r.left - base.left - 2;
          const y0 = r.top - base.top - 2;
          const free = (dx: number, dy: number) => {
            const x = x0 + dx;
            const y = y0 + dy;
            if (x < 0 || y < 0 || x + w > W || y + h > H) return false;
            return !placed.some((q) => x < q.x + q.w && x + w > q.x && y < q.y + q.h && y + h > q.y);
          };
          // Essais du plus proche au plus loin : dessus / dessous, côtés, diagonales, puis deux crans.
          const sx = Math.ceil(w / 2) + 2;
          const sy = h + 1;
          const tries: [number, number][] = [[0, 0], [0, -sy], [0, sy], [sx, 0], [-sx, 0], [sx, -sy], [-sx, -sy], [sx, sy], [-sx, sy], [0, -2 * sy], [0, 2 * sy], [2 * sx, 0], [-2 * sx, 0]];
          const pick = tries.find(([dx, dy]) => free(dx, dy)) || [0, 0];
          el.style.marginLeft = `${pick[0]}px`;
          el.style.marginTop = `${pick[1]}px`;
          placed.push({ x: x0 + pick[0], y: y0 + pick[1], w, h });
        }
      } catch { /* pastilles laissées en place */ }
    };
    const t = window.setTimeout(run, 0);
    map.on("zoomend moveend resize", run);
    return () => { window.clearTimeout(t); map.off("zoomend moveend resize", run); };
  }, [map, dep]);
  return null;
}

export default function CandidatesMap0512({
  home,
  homeLabel,
  pins,
  ariaLabel,
  onPick,
  onShown,
}: {
  home: { lat: number; lng: number };
  homeLabel: string;
  pins: CandPin0512[];
  ariaLabel: string;
  onPick: (id: string) => void;
  onShown?: () => void;
}) {
  useEffect(() => { onShown?.(); }, [onShown]);
  const homeIcon = useMemo(
    () => L.divIcon({ className: "hps-cand-home-0512", html: `<span title="${esc(homeLabel)}" style="display:block;filter:drop-shadow(0 3px 6px rgba(35,23,21,.35))">${HOME_SVG}</span>`, iconSize: [38, 38], iconAnchor: [19, 19] }),
    [homeLabel],
  );
  const placed = useMemo(() => pins.map((p) => ({ ...p, ...fuzz0512(p.lat, p.lng, p.id) })), [pins]);
  const icons = useMemo(
    () =>
      placed.map((p) => {
        const c = ROLE_COLOR[p.role];
        const style = p.active
          ? `background:${c};color:#fff;box-shadow:0 0 0 2px #fff,0 4px 10px rgba(35,23,21,.35);`
          : `background:#fff;color:#231715;box-shadow:inset 0 0 0 2px ${c},0 4px 10px rgba(35,23,21,.28);`;
        const html = `<span data-cand-pin-0512="${esc(p.id)}" data-active="${p.active ? "1" : "0"}" style="display:inline-flex;align-items:center;justify-content:center;transform:translate(-50%,-50%);white-space:nowrap;cursor:pointer;min-height:30px;padding:0 10px;border-radius:999px;font:800 13px/1 Nunito,system-ui,sans-serif;${style}" data-fav="${p.fav ? "1" : "0"}">${p.fav ? HEART_0512(p.active ? "#fff" : "#C92A12") : ""}${esc(p.label)}</span>`;
        return L.divIcon({ className: "hps-cand-pin-0512", html, iconSize: [0, 0], iconAnchor: [0, 0] });
      }),
    [placed],
  );
  const points = useMemo<[number, number][]>(() => [[home.lat, home.lng], ...placed.map((p) => [p.lat, p.lng] as [number, number])], [home.lat, home.lng, placed]);

  return (
    <div role="region" aria-label={ariaLabel} className="h-full w-full">
      <MapContainer
        center={[home.lat, home.lng]}
        zoom={13}
        minZoom={3}
        maxZoom={MAX_ZOOM_0512}
        style={{ height: "100%", width: "100%", background: "#FBE9E5" }}
        zoomControl={false}
        scrollWheelZoom={false}
        attributionControl={false}
        dragging={!L.Browser.mobile}
        touchZoom
        doubleClickZoom
      >
        <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" maxZoom={MAX_ZOOM_0512} />
        <FitAll points={points} />
        <Declutter dep={placed.map((p) => `${p.id}:${p.active ? 1 : 0}`).join("|")} />
        <Marker position={[home.lat, home.lng]} icon={homeIcon} keyboard={false} interactive={false} zIndexOffset={2000} />
        {placed.map((p, i) => (
          <Marker
            key={p.id}
            position={[p.lat, p.lng]}
            icon={icons[i]}
            title={p.ariaLabel}
            alt={p.ariaLabel}
            zIndexOffset={p.active ? 1000 : 0}
            eventHandlers={{ click: () => onPick(p.id), keypress: (e) => { const k = (e.originalEvent as KeyboardEvent).key; if (k === "Enter" || k === " ") onPick(p.id); } }}
          />
        ))}
      </MapContainer>
    </div>
  );
}
