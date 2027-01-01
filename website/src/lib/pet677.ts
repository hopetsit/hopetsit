// 677 (LEO, 01/01/2027) — L'ANIMAL SANS NOM DANS UNE PHRASE : « ton animal » pour son propriétaire, « l'animal » pour le gardien ou le
// promeneur (contrat build_677, C1 et D6), avec les contractions (« vom Tier », « dell'animale », « do animal ») et une majuscule en
// début de phrase. Pur, sans React : testé par scripts/test-mots677.mjs.
import { h664 } from "./i18n/hub664";
import type { Lang } from "./i18n/langs";
import { m677 } from "./i18n/mots677";
import { upper677 } from "./care677";

/** « ton animal » pour son propriétaire, « l'animal » pour le gardien ou le promeneur. */
export const pet677 = (lang: Lang | string, isOwner: boolean): string => (isOwner ? h664(lang, "bh0812_pet_fallback") : m677(lang, "pet_any677"));

// « von » + « das Tier » = « vom Tier » ; « di » + « l'animale » = « dell'animale » ; « de » + « o animal » = « do animal ».
const MERGE: Record<string, [RegExp, string][]> = {
  de: [[/\bvon das /gi, "vom "], [/\bmit das /gi, "mit dem "], [/\bvon dein /gi, "von deinem "], [/\bmit dein /gi, "mit deinem "]],
  it: [[/\bdi l'/gi, "dell'"], [/\bdi il /gi, "del "], [/\ba l'/gi, "all'"], [/\ba il /gi, "al "]],
  pt: [[/\bde o /gi, "do "], [/\ba o /gi, "ao "]],
};
const VOWEL = /^[aeiouhàâäæéèêëîïôöœùûü]/i;
/** Met un nom à la place de `{token}` : « Garde d'Inès » en français (même règle que l'app, utils/de_nom667.dart). */
export function putName677(text: string, token: string, v: string, lang: string): string {
  const t = `{${token}}`;
  return (lang.startsWith("fr") && VOWEL.test(v) ? text.replace(new RegExp(`\\b([Dd])e \\{${token}\\}`, "g"), (_, d) => `${d}'${t}`) : text).split(t).join(v);
}
/** Met l'animal à la place de `{pet}`. Sans nom : « ton animal » / « l'animal », contracté, et avec une majuscule en début de phrase. */
export function putPet677(text: string, pet: string, lang: string, isOwner: boolean): string {
  if (pet) return putName677(text, "pet", pet, lang);
  const any = pet677(lang, isOwner), rules = MERGE[lang.slice(0, 2)] || [];
  return text.replace(/(^|[.!?]\s+)\{pet\}/g, (_, a) => a + upper677(any))
    .replace(/(\S+ )?\{pet\}/g, (_, before = "") => rules.reduce((s, [re, to]) => s.replace(re, (m) => (/^[A-Z]/.test(m) ? upper677(to) : to)), before + any));
}
