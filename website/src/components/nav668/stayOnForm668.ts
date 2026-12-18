// 1011 (ZOE point 8) — sur la page d'arrivée de la pub (/demande, /request), « Publier » faisait QUITTER la page
// vers /garde-animaux/paris alors que le formulaire est sous les yeux. Il ramène au formulaire.
// 18/12/2026 (NAV 668) — déplacé ici depuis Header.tsx, qui le réexporte à l'identique (le pied de page l'importe).
export const AD_PAGES_1011 = ["/demande", "/request"];

export function stayOnForm1011(e: { preventDefault: () => void }) {
  e.preventDefault();
  try {
    const el = document.getElementById("publier") || document.querySelector("[data-testid^='demande-']");
    if (el) (el as HTMLElement).scrollIntoView({ behavior: "smooth", block: "start" });
    else window.scrollTo({ top: 0, behavior: "smooth" });
  } catch { /* rien */ }
}
