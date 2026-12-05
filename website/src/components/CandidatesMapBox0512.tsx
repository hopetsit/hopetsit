"use client";

// 05/12/2026 (LEO) — cadre de la carte des candidats (/application/<id>) : chargement dynamique sans SSR
// (Leaflet touche `window`) + limite d'erreur. Si la carte plante (Leaflet, tuiles, morceau JS introuvable),
// le cadre disparaît en silence : la liste et le paiement restent utilisables.

import { Component, type ReactNode } from "react";
import dynamic from "next/dynamic";
import type { CandPin0512 } from "@/components/CandidatesMap0512";

const CandidatesMap0512 = dynamic(() => import("@/components/CandidatesMap0512"), {
  ssr: false,
  loading: () => <div className="h-full w-full animate-pulse" style={{ background: "#FBE9E5" }} />,
});

class MapBoundary0512 extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(err: unknown) {
    try { console.warn("[cand-map-0512] carte désactivée :", err); } catch { /* rien */ }
  }
  render() { return this.state.failed ? null : this.props.children; }
}

export function CandidatesMapBox0512(props: {
  home: { lat: number; lng: number };
  homeLabel: string;
  pins: CandPin0512[];
  ariaLabel: string;
  note: string;
  onPick: (id: string) => void;
  onShown?: () => void;
}) {
  const { note, ...mapProps } = props;
  return (
    <MapBoundary0512>
      <div className="mt-2" data-cand-map-0512={props.pins.length}>
        <div className="relative isolate h-[152px] overflow-hidden rounded-2xl bg-white md:h-[240px]" style={{ boxShadow: "0 6px 16px -10px rgba(35,23,21,.35)" }}>
          <CandidatesMap0512 {...mapProps} />
        </div>
        <p className="mt-1.5 text-[11px] font-semibold leading-snug" style={{ color: "#6E4F48" }}>{note}</p>
      </div>
    </MapBoundary0512>
  );
}
