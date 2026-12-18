// 25/09/2026 (PawMap 585, lot 2 — bug 16) — formulaire de RÉSERVATION DIRECTE : services et créneau envoyé.
// 17/12/2026 (667, Daniel : « 2 jours partout », « le supplément, oui, l'appliquer ») — le site ne calcule plus AUCUN prix ici :
// jours, semaine, mois, palier de promenade, supplément par animal, frais et total viennent de POST /pricing/estimate
// { direct: true }, le calcul de la réservation elle-même (backend : utils/directPrice667). Testé par test-bookingEstimate.mjs.
//
// Types de service envoyés (valeurs canoniques acceptées par le serveur) :
//   gardien  : house_sitting (+ lieu owners_home | sitters_home), home_visit,
//              day_care, long_stay ;
//   promeneur : dog_walking (+ duration 30 / 60 / 120).

export type SitterService = "house_sitting" | "home_visit" | "day_care" | "long_stay";
export type WalkerService = "dog_walking";
export type BookService = SitterService | WalkerService;

export const SITTER_SERVICES: SitterService[] = ["house_sitting", "home_visit", "day_care", "long_stay"];
export const WALK_DURATIONS = [30, 60, 120] as const;
export const VISIT_DURATIONS = [30, 60] as const;

export type EstimateInput = {
  role: "sitter" | "walker";
  service: BookService;
  /** Début : date AAAA-MM-JJ + heure HH:MM. */
  startDate: string;
  startTime: string;
  /** Fin (garde à domicile, long séjour) : date AAAA-MM-JJ + heure HH:MM. */
  endDate?: string;
  endTime?: string;
  durationMinutes?: number;
  pets: number;
};

/** Début et fin EFFECTIFS envoyés au serveur (null si incomplet). */
export function bookingWindow(i: EstimateInput): { start: Date; end: Date } | null {
  if (!i.startDate) return null;
  const start = new Date(`${i.startDate}T${i.startTime || "09:00"}:00`);
  if (Number.isNaN(start.getTime())) return null;
  let end: Date;
  if (i.service === "house_sitting" || i.service === "long_stay") {
    if (!i.endDate) return null;
    end = new Date(`${i.endDate}T${i.endTime || i.startTime || "09:00"}:00`);
  } else if (i.service === "day_care") {
    end = new Date(start.getTime() + 8 * 3600000); // même filet que le serveur
  } else {
    end = new Date(start.getTime() + (i.durationMinutes || 60) * 60000);
  }
  if (Number.isNaN(end.getTime()) || end <= start) return null;
  return { start, end };
}
