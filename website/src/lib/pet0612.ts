// 06/12/2026 (LEO) — logique pure de la fiche de l'animal (sans React), partagée par components/Pet0612.tsx et testée
// par scripts/test-leo0612b.mjs. Lecture tolérante de ce que le serveur envoie : champ absent = rien, rien d'inventé.
import { pt0612 } from "@/lib/i18n/pet0612";

export type PetTone0612 = "owner" | "sitter" | "walker";
export type Species0612 = "dog" | "cat" | "bird" | "nac" | "reptile" | "other";

export const PET_TONE_0612: Record<PetTone0612, { c: string; dark: string; light: string; mid: string; grad: string; g1: string; g2: string }> = {
  owner: { c: "#CF3A0B", dark: "#A82E06", light: "#FFEEE2", mid: "#FFD0B2", grad: "linear-gradient(135deg,#F5551A,#E53715)", g1: "#FD6D1C", g2: "#E53715" },
  sitter: { c: "#215DEB", dark: "#215DEB", light: "#EDF3FF", mid: "#C4D6FF", grad: "linear-gradient(135deg,#2B6AFD,#215DEB)", g1: "#4B82FF", g2: "#215DEB" },
  walker: { c: "#078A3C", dark: "#077A38", light: "#E4FAED", mid: "#A4EAC2", grad: "linear-gradient(135deg,#0A9A45,#078A3C)", g1: "#0CB553", g2: "#078A3C" },
};

export type PetView0612 = {
  id: string;
  name: string;
  species: Species0612;
  breed: string;
  age: number | null;
  sex: "male" | "female" | "";
  weight: string;
  height: string;
  photos: string[];
  traits: string[];
  habitTags: string[];
  bio: string;
  vax: string;
  sterilized: boolean;
  microchipped: boolean;
  /** Serveur 655 : « yes » | « no » | « unknown » (affiché « non précisé », jamais « non »).
   *  Serveur d'avant (booléen seul) : « yes » si vrai, sinon « » = rien d'affiché. */
  sterilizedState: "yes" | "no" | "unknown" | "";
  microchippedState: "yes" | "no" | "unknown" | "";
  compat: { children: string; dogs: string; cats: string; nac: string };
  treatment: string;
  allergies: string;
  food: string;
  sleep: string;
  housetrained: string;
  leash: string;
  energy: string;
  fears: string;
};

const okUrl = (u: unknown): string => {
  const s = typeof u === "string" ? u.trim() : "";
  return /^https?:\/\/[^\s"'<>]+$/i.test(s) ? s : "";
};
const str = (v: unknown): string => (typeof v === "string" ? v.trim() : typeof v === "number" && Number.isFinite(v) ? String(v) : "");
const urlOf = (v: unknown): string => okUrl(typeof v === "string" ? v : v && typeof v === "object" ? (v as { url?: unknown }).url : "");

/** Espèce à partir de `category` / `animalTypes` (clés de l'app, et quelques saisies libres courantes). */
export function speciesOf0612(raw: unknown): Species0612 {
  const k = str(raw).toLowerCase();
  if (!k) return "other";
  if (/^(dog|dogs|chien|chiot|perro|hund|cane|c[aã]o|pies|puppy|개|강아지|犬)/.test(k)) return "dog";
  if (/^(cat|cats|chat|chaton|gato|katze|gatto|kot|kitten|고양이|猫)/.test(k)) return "cat";
  if (/^(bird|oiseau|p[aá]jaro|vogel|uccello|p[aá]ssaro|ptak|새|鳥)/.test(k)) return "bird";
  if (/^(reptile|reptil|rettile|gad|tortue|turtle|tortoise|serpent|snake|l[eé]zard|파충류|爬虫)/.test(k)) return "reptile";
  if (/^(nac|rabbit|lapin|conejo|kaninchen|coniglio|coelho|kr[oó]lik|hamster|rongeur|rodent|cobaye|furet|토끼|うさぎ|small)/.test(k)) return "nac";
  return "other";
}

/** Une entrée `pets[]` du serveur (demande, réservation) → vue de la fiche. Lecture tolérante : champ absent = vide. */
export function petView0612(raw: unknown): PetView0612 | null {
  if (!raw || typeof raw !== "object") return null;
  const p = raw as Record<string, unknown>;
  const name = str(p.petName) || str(p.name);
  const photos: string[] = [];
  const push = (u: string) => { if (u && !photos.includes(u)) photos.push(u); };
  push(urlOf(p.avatar));
  if (Array.isArray(p.photos)) for (const x of p.photos) push(urlOf(x));
  if (Array.isArray(p.gallery655)) for (const x of p.gallery655) push(urlOf(x)); // serveur 655 : galerie complète
  const ageRaw = typeof p.age === "number" ? p.age : parseInt(str(p.age).replace(/[^\d]/g, ""), 10);
  const sex = str(p.sex || p.gender).toLowerCase();
  const c = (p.compatibilities && typeof p.compatibilities === "object" ? p.compatibilities : {}) as Record<string, unknown>;
  const h = (p.habits && typeof p.habits === "object" ? p.habits : {}) as Record<string, unknown>;
  const arr = (v: unknown) => (Array.isArray(v) ? v.map(str).filter(Boolean) : []);
  const particular = arr(p.particularities).join(" · ");
  return {
    id: str(p.id) || str(p._id) || name,
    name,
    species: speciesOf0612(p.category),
    breed: str(p.breed),
    age: Number.isFinite(ageRaw) && ageRaw > 0 && ageRaw < 60 ? ageRaw : null,
    sex: sex === "male" || sex === "female" ? sex : "",
    weight: str(p.weight).replace(/^0+(\s*(kg|cm|m))?$/i, ""),
    height: str(p.height).replace(/^0+(\s*(kg|cm|m))?$/i, ""),
    photos,
    traits: arr(p.characterTraits),
    habitTags: arr(h.tags),
    bio: str(p.bio),
    vax: str(p.vaccinationStatus),
    // 06/12 (BOB) — l'état à trois valeurs du serveur prime : « unknown » n'est jamais lu comme « non ».
    sterilized: tri655(p.sterilizedState655, p.sterilized),
    microchipped: tri655(p.microchippedState655, p.microchipped),
    sterilizedState: state655(p.sterilizedState655, p.sterilized),
    microchippedState: state655(p.microchippedState655, p.microchipped),
    compat: { children: str(c.withChildren), dogs: str(c.withDogs), cats: str(c.withCats), nac: str(c.withNac) },
    // Champs que le serveur n'envoie pas encore dans une demande (signalés à BOB) : affichés dès qu'ils arrivent.
    treatment: [str(p.currentTreatments), particular].filter(Boolean).join(" · "),
    allergies: str(p.medicationAllergies),
    food: str(p.foodRestrictions) || str(h.food),
    sleep: str(h.sleep),
    housetrained: str(h.housetrained),
    leash: str(h.leashBehaviour),
    energy: str(h.energyLevel),
    fears: str(h.fears),
  };
}

/** Animaux d'une demande / réservation : les fiches, sinon les espèces (`animalTypes`) et le nombre. */
export function petsOf0612(x: { pets?: unknown; animalTypes?: unknown; animalCount?: unknown } | null | undefined): { pets: PetView0612[]; species: Species0612[]; count: number } {
  const pets = Array.isArray(x?.pets) ? (x!.pets as unknown[]).map(petView0612).filter((p): p is PetView0612 => !!p) : [];
  const species = Array.isArray(x?.animalTypes) ? (x!.animalTypes as unknown[]).map(speciesOf0612) : [];
  const n = Number(x?.animalCount);
  // 667 (cas réel : 2 chihuahuas, une seule fiche) — le nombre dit par le propriétaire compte, même avec une fiche jointe.
  const count = Math.max(pets.length, Number.isFinite(n) && n > 0 ? Math.round(n) : pets.length ? 0 : species.length);
  return { pets, species: species.filter((s, i) => species.indexOf(s) === i), count };
}

/** « Rex · Golden retriever · 3 ans » (un animal), « Rex et Mia » (plusieurs), « Chien » (sans fiche). */
/** 06/12 (BOB) — « 2 ans » ne se coupe jamais, dans aucune langue ; c'est la race qui passe à la ligne. */
function state655(st: unknown, b: unknown): "yes" | "no" | "unknown" | "" {
  if (st === "yes" || st === "no" || st === "unknown") return st;
  return b === true ? "yes" : "";
}
function tri655(st: unknown, b: unknown): boolean {
  return state655(st, b) === "yes";
}

export function ageText0612(lang: string, age: number | null | undefined): string {
  if (!age) return "";
  // Espaces insécables + « word joiner » entre les caractères : en japonais (« 2歳 ») ou en coréen la ligne peut
  // sinon se couper entre le chiffre et l'unité, même sans espace.
  return Array.from(pt0612(lang, age === 1 ? "m_age_1" : "m_age_n", { n: age }).replace(/ /g, "\u00A0")).join("\u2060");
}

/** 06/12 (BOB) — les morceaux de la ligne (« Rex », « Corgi », « 3 ans ») : l'affichage les sépare par « · » sans
 *  jamais commencer une ligne par un point médian (PetHeadText0612). Le dernier morceau est l'âge quand il existe. */
export function petHeadParts0612(lang: string, speciesLabel: (s: Species0612) => string, data: { pets: PetView0612[]; species: Species0612[]; count: number }): string[] {
  const { pets, species, count } = data;
  // 667 — plus d'animaux que de fiches : « 2 animaux » d'abord, puis ce qu'on sait d'eux.
  if (pets.length && count > pets.length) return [pt0612(lang, "m_n_animals", { n: count }), ...petHeadParts0612(lang, speciesLabel, { ...data, count: pets.length })];
  if (pets.length === 1) {
    const p = pets[0];
    return [p.name || speciesLabel(p.species), p.breed || (p.name ? speciesLabel(p.species) : ""), ageText0612(lang, p.age)].filter(Boolean);
  }
  if (pets.length > 1) {
    const names = pets.map((p) => p.name || speciesLabel(p.species));
    if (names.length === 2) return [pt0612(lang, "m_and2", { a: names[0], b: names[1] })];
    if (names.length === 3) return [pt0612(lang, "m_and3", { a: names[0], b: names[1], c: names[2] })];
    return [pt0612(lang, "m_andn", { a: names[0], b: names[1], n: names.length - 2 })];
  }
  const sp = species.map(speciesLabel);
  return (count > 1 ? [pt0612(lang, "m_n_animals", { n: count }), ...sp] : sp).filter(Boolean);
}

/** La même ligne en texte (« Rex · Corgi · 3 ans ») : lecteurs d'écran, bulles d'une ligne, prénoms. */
export function petHead0612(lang: string, speciesLabel: (s: Species0612) => string, data: { pets: PetView0612[]; species: Species0612[]; count: number }): string {
  const parts = petHeadParts0612(lang, speciesLabel, data);
  // l'âge reste collé à son point médian (jamais « Rex · Corgi · » / « 3 ans » dans un texte brut)
  if (parts.length > 1 && data.pets.length === 1 && data.pets[0].age) return `${parts.slice(0, -1).join(" · ")} ·\u00A0${parts[parts.length - 1]}`;
  return parts.join(" · ");
}

/** Les prénoms seuls (« Rex », « Rex et Mia ») pour « Pour Rex » / les invitations. */
export function petNames0612(lang: string, speciesLabel: (s: Species0612) => string, pets: PetView0612[]): string {
  return petHead0612(lang, speciesLabel, { pets: pets.length === 1 ? [{ ...pets[0], breed: "", age: null, name: pets[0].name || speciesLabel(pets[0].species) }] : pets, species: [], count: pets.length })
    .split(" · ")[0];
}

