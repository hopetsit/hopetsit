// 04/10/2026 (611, LEO) — RANGS façon Waze (contrat de PAM :
// ~/hopetsit-social/ranks_611/CONTRAT.md) : Découvreur → Explorateur →
// Guide → Ambassadeur → Légende (noms 639 ; clés internes puppy… inchangées).
//
// Le site ne calcule JAMAIS un rang : il lit le champ `rank` que le serveur
// envoie ({key, level, pointsEarned, nextAt, nextKey}). Champ absent ou
// illisible (ancien serveur, projection partielle) → null → rien affiché
// (jamais de faux « Découvreur »). Les seuils ne servent qu'à la barre.
// Teintes = celles de l'app (frontend/lib/widgets/paw_rank611.dart), pleines,
// zéro gris, une version claire et une version sombre.
// Le rang est honorifique : aucun avantage payant, aucune valeur en argent.

export const RANK_KEYS_611 = ["puppy", "young_dog", "adult_dog", "pack_leader", "legend"] as const;
export type RankKey611 = (typeof RANK_KEYS_611)[number];
export const RANK_MINS_611 = [0, 150, 800, 3000, 10000] as const;

export type Rank611 = {
  key: RankKey611;
  level: number; // 1..5
  pointsEarned: number;
  nextAt: number | null;
  nextKey: RankKey611 | null;
};

/** Bloc `ranks611` de GET /pawpoints/catalog (absent sur un ancien serveur). */
export type RanksCatalog611 = {
  version: number;
  langs?: string[];
  ranks: { level: number; key: RankKey611; min: number; color: string; texts: Record<string, string> }[];
  texts?: { title?: Record<string, string>; explainer?: Record<string, string>; noMoney?: Record<string, string> };
  rules?: { basedOn?: string; money?: boolean; paidPerks?: boolean };
};

const isKey = (k: unknown): k is RankKey611 => typeof k === "string" && (RANK_KEYS_611 as readonly string[]).includes(k);
const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);

/** Lit un `rank` du serveur ; null si absent ou illisible. */
export function parseRank611(raw: unknown): Rank611 | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const level = num(r.level);
  if (!isKey(r.key) || level == null || level < 1 || level > 5 || RANK_KEYS_611[level - 1] !== r.key) return null;
  const nextAt = num(r.nextAt);
  return {
    key: r.key,
    level,
    pointsEarned: Math.max(0, Math.floor(num(r.pointsEarned) ?? 0)),
    nextAt: nextAt == null ? null : nextAt,
    nextKey: isKey(r.nextKey) ? r.nextKey : null,
  };
}

/** Lit le bloc `ranks611` du catalogue ; null si absent ou incomplet. */
export function parseRanksCatalog611(raw: unknown): RanksCatalog611 | null {
  if (!raw || typeof raw !== "object") return null;
  const c = raw as RanksCatalog611;
  if (!Array.isArray(c.ranks) || c.ranks.length !== 5) return null;
  if (!c.ranks.every((r) => isKey(r?.key) && typeof r.min === "number" && typeof r.color === "string" && r.texts)) return null;
  return { ...c, ranks: [...c.ranks].sort((a, b) => a.level - b.level) };
}

export function rankIsTop(r: Rank611): boolean {
  return r.nextAt == null;
}
export function rankPointsToNext(r: Rank611): number {
  return r.nextAt == null ? 0 : Math.max(0, r.nextAt - r.pointsEarned);
}
/** Progression 0..1 entre le seuil du rang et le suivant (1 = Légende). */
export function rankProgress(r: Rank611): number {
  if (r.nextAt == null) return 1;
  const from = RANK_MINS_611[Math.min(4, Math.max(0, r.level - 1))];
  const span = r.nextAt - from;
  if (span <= 0) return 1;
  return Math.min(1, Math.max(0, (r.pointsEarned - from) / span));
}

export type RankStyle611 = { base: string; lightBg: string; lightInk: string; darkBg: string; darkInk: string; lightPipOff: string; darkPipOff: string; lightBorder: string; darkBorder: string };
// Couleurs PLEINES (pas d'opacité : sur fond clair elle redevient grise) —
// les « crans éteints » et bordures sont des mélanges pleins calculés une fois.
const STYLES: RankStyle611[] = [
  // Découvreur (puppy) — miel
  { base: "#FFA721", lightBg: "#FFEAC3", lightInk: "#703A00", darkBg: "#532A00", darkInk: "#FFD68C", lightPipOff: "#FFD68D", darkPipOff: "#A75D00", lightBorder: "#FFCE79", darkBorder: "#F29503" },
  // Explorateur (young_dog) — orange
  { base: "#F5551A", lightBg: "#FFEAC4", lightInk: "#8E2705", darkBg: "#571703", darkInk: "#FFD58A", lightPipOff: "#FFBE97", darkPipOff: "#B43207", lightBorder: "#FFAC7A", darkBorder: "#E53715" },
  // Guide (adult_dog) — brique
  { base: "#E33714", lightBg: "#FFE0CC", lightInk: "#992A05", darkBg: "#5E1903", darkInk: "#FFC49F", lightPipOff: "#FFBE96", darkPipOff: "#AB2F06", lightBorder: "#FFAA76", darkBorder: "#CE3A0B" },
  // Ambassadeur (pack_leader) — violet royal
  { base: "#DB2C65", lightBg: "#FFDFE9", lightInk: "#971845", darkBg: "#751134", darkInk: "#FFC9D8", lightPipOff: "#FFABC2", darkPipOff: "#A51B4B", lightBorder: "#FE87A8", darkBorder: "#C8245B" },
  // Légende — or
  { base: "#D37C00", lightBg: "#FFE7BC", lightInk: "#643400", darkBg: "#4E2800", darkInk: "#FFCC73", lightPipOff: "#FFD589", darkPipOff: "#8B4B00", lightBorder: "#FFC258", darkBorder: "#BB6B00" },
];
export function rankStyle611(level: number): RankStyle611 {
  return STYLES[Math.min(4, Math.max(0, level - 1))];
}

/** Nom du rang dans la langue du site (clés rank611_*, textes de PAM). */
export function rankName611(t: (k: string) => string, key: RankKey611 | null | undefined): string {
  return key ? t(`rank611_${key}`) : "";
}

/** Glyphes maison (mêmes tracés que l'app : patte pleine, couronne pour Légende). */
export const RANK_PAW_PATH =
  "M12 10.5c-3 0-6 3.6-6 6.2 0 1.7 1.4 2.6 3 2.3 1.1-.2 2-.6 3-.6s1.9.4 3 .6c1.6.3 3-.6 3-2.3 0-2.6-3-6.2-6-6.2z";
export const RANK_PAW_TOES: [number, number][] = [[6.5, 9], [10, 5.6], [14, 5.6], [17.5, 9]];
export const RANK_CROWN_PATH = "M3.5 8.5l4.5 4L12 5.5l4 7 4.5-4-1.5 10h-14z";
