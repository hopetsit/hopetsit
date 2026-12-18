"use client";

// 27/11/2026 (BOB, ordre de Daniel : « je veux que les propriétaires passent par l'app ») — build 647.
// https://www.hopetsit.com/app/demande?l=<contact>&next=<cible> est un LIEN UNIVERSEL : sur un téléphone où
// l'app 647 est installée, c'est l'app qui s'ouvre, déjà connectée, sur la demande ou la candidature.
// Cette page n'est donc vue que SANS l'app (ou sur ordinateur) : elle renvoie tout de suite vers la page du
// site qui ouvre la session sans mot de passe (/posts/confirmer), avec exactement les mêmes paramètres.
// Aucun contenu propre, aucun hook après un retour anticipé.
import { useEffect } from "react";
import { Rex667 } from "@/components/Kit667";

export default function AppDemandeRedirect647() {
  useEffect(() => {
    let qs = "";
    try { qs = window.location.search || ""; } catch { qs = ""; }
    window.location.replace(`/posts/confirmer${qs}`);
  }, []);
  return (
    <main className="min-h-[60vh] bg-[#FFF5EB] px-4 py-16 text-center" data-testid="app-demande-647">
      <Rex667 pose="happy" size={132} className="mx-auto" />
      <p className="mt-4 text-base font-semibold text-[#6A3825]">…</p>
    </main>
  );
}
