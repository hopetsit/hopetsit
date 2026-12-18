// 18/12/2026 (HOME, refonte « Web 668 ») — libellés de la fiche de demande de l'accueil, donnés à ParisHeroForm par la
// prop `v668`. Fichier de TYPES seulement : ParisHeroForm l'importe avec `import type` (rien n'est ajouté au poids des
// autres pages qui utilisent le formulaire : /demande, /request, /garde-animaux/paris, pages villes).
export type ServiceId668 = "garde" | "journee" | "promenade" | "visites";
export type Animal668 = "chien" | "chat" | "autre";

export type Texts668 = {
  /** Libellés des 4 services (identifiants du formulaire : garde = house_sitting, journee = day_care, promenade = dog_walking, visites = home_visit). */
  services: Record<ServiceId668, string>;
  service: string;
  where: string;
  city: string;
  country: string;
  when: string;
  dates: string;
  pet: string;
  animals: Record<Animal668, string>;
  next: string;
  back: string;
  publish: string;
  posting: string;
  required: string;
  datesError: string;
  free: string;
  step2Title: string;
  /** « Étape {n} sur 2 » */
  stepOf: string;
  recap: string;
  draftKept: string;
  draftClear: string;
};
