"use client";

// 17/12/2026 (LEO) — porte de la rencontre gratuite : l'interrupteur du serveur est lu d'abord (GET /pre-meet667/status) ; éteint,
// absent ou en panne → rien ne s'affiche et les écrans (components/Meet667) ne sont même pas téléchargés.
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { preMeetStatus667 } from "@/lib/api";

export const MeetThreadTop667 = dynamic(() => import("@/components/Meet667").then((m) => m.MeetThreadTop667), { ssr: false });
export const MeetThreadCard667 = dynamic(() => import("@/components/Meet667").then((m) => m.MeetThreadCard667), { ssr: false });
const MyMeets667 = dynamic(() => import("@/components/Meet667").then((m) => m.MyMeets667), { ssr: false });

/** Mes rencontres, sur le tableau de bord (une) et dans Réservations › Rendez-vous (toutes). */
export function MyMeetsGate667(p: { lang: string; all?: boolean; className?: string }) {
  const [on, setOn] = useState(false);
  useEffect(() => { let alive = true; void preMeetStatus667().then((v) => { if (alive) setOn(v); }); return () => { alive = false; }; }, []);
  return on ? <MyMeets667 {...p} /> : null;
}
