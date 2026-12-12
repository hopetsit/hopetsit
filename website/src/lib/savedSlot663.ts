// 663 (LEO, lot FINITIONS) — LE CRÉNEAU RÉELLEMENT ENREGISTRÉ d'une demande qu'on vient de publier depuis le
// formulaire court (accueil, page de la pub : un jour + une heure de départ, envoyés en « jour seul » + `timeFrom`).
// Le serveur recale un départ arrivé avec quelques minutes de retard (backend/src/utils/pastStart663.js,
// resolveDayOnlyTimed : `timeFrom` devient « dès que possible ») : l'écran de fin doit donc montrer ce qui est en
// ligne, pas ce qui a été tapé. La demande est relue avec la session que la publication vient d'ouvrir ; sans session
// (compte déjà existant), demande illisible ou réseau coupé : { slot: "", shifted: false } — rien n'est affiché,
// jamais une heure supposée.
import { getPostById } from "@/lib/api";
import { hmOf663, hourSlot663, slotNoBreak663 } from "@/lib/slot663";

export async function readSavedSlot663(postId: string | null | undefined, sentTimeFrom: string, lang: string): Promise<{ slot: string; shifted: boolean }> {
  const none = { slot: "", shifted: false };
  const id = String(postId || "").trim();
  if (!id) return none;
  try {
    const saved = await getPostById(id);
    if (!saved) return none;
    const slot = hourSlot663(saved, { now: new Date(), lang });
    if (!slot) return none;
    const a = hmOf663(sentTimeFrom);
    const b = hmOf663(saved.timeFrom);
    // Texte prêt à afficher : une heure ne se coupe jamais en deux lignes (« 19 h 10 »).
    return { slot: slotNoBreak663(slot), shifted: !!a && !!b && (a[0] !== b[0] || a[1] !== b[1]) };
  } catch {
    return none;
  }
}
