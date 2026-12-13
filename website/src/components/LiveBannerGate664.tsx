"use client";

// 664 (LEO, 13/12/2026) — la bannière en direct et le son ne se chargent QUE pour une personne connectée : les pages
// d'arrivée (accueil, villes, pub) ne portent pas un octet de plus pour un visiteur.
import dynamic from "next/dynamic";
import { useAuth } from "@/lib/useAuth";

const LiveBanner664 = dynamic(() => import("@/components/LiveBanner664"), { ssr: false });

export default function LiveBannerGate664() {
  const { user, ready } = useAuth();
  return ready && user ? <LiveBanner664 /> : null;
}
