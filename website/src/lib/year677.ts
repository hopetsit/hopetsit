// 677 (LEO, 01/01/2027 — Daniel : « passer le site copyright 2027 en bas », puis « Oui, fais-le ») — l'année en bas du site.
// Une page fabriquée à l'avance garde l'année de sa construction (« © 2026 » le 1er janvier). React reprend d'abord CETTE
// année (la même des deux côtés : aucun avertissement d'hydratation), puis écrit aussitôt l'année du visiteur.
import { useSyncExternalStore } from "react";

const never = () => () => {};
const now = () => new Date().getFullYear();
const built = () => Number(process.env.BUILD_YEAR_677) || now();
export const useYear677 = (): number => useSyncExternalStore(never, now, built);
