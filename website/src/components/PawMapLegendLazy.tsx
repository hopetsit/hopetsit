"use client";

// 14/12/2026 (LEO) — l'aide « ? » de la carte n'est téléchargée que quand on l'ouvre (textes en 9 langues + dessins).
// Après une mise en ligne, un onglet resté ouvert peut demander un fichier qui n'existe plus : au lieu de planter la
// page, on la recharge une fois (la carte retrouve sa place, l'aide s'ouvre au prochain appui).
import dynamic from "next/dynamic";
import { useEffect } from "react";

function ReloadOnce() {
  useEffect(() => { window.location.reload(); }, []);
  return null;
}

export const PawMapLegendLazy = dynamic(
  () => import("@/components/PawMapLegendModal").then((m) => m.PawMapLegendModal).catch(() => ReloadOnce as unknown as typeof import("@/components/PawMapLegendModal")["PawMapLegendModal"]),
  { ssr: false },
);

export default PawMapLegendLazy;
