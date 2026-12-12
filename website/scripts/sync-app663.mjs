// 663 (LEO, 12/12/2026 — règle de Daniel « l'app et le web toujours alignés ») — MÊMES MOTS QUE L'APP.
//   node scripts/sync-app663.mjs          → réécrit src/lib/i18n/app663.ts
//   node scripts/sync-app663.mjs --check  → sortie 1 si le fichier du site n'est plus à jour avec l'app
// Les textes du build 663 (formulaire de promenade, refus « trop loin », proposition de prix, carte « N gardiens
// t'ont écrit » de l'accueil) sont écrits UNE fois,
// dans l'app : frontend/lib/localization/v565/{form663,pawmap663,prix663,accueil663}_i18n.dart (+ 2 clés de
// cand655_i18n.dart : la proposition de prix vue par le prestataire). Ce script les recopie tels
// quels pour le site (9 langues). On ne retouche jamais app663.ts à la main : on corrige l'app puis on relance.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const APP = join(here, "..", "..", "frontend", "lib", "localization", "v565");
const OUT = join(here, "..", "src", "lib", "i18n", "app663.ts");
const FILES = ["form663_i18n.dart", "pawmap663_i18n.dart", "prix663_i18n.dart", "accueil663_i18n.dart", "cand655_i18n.dart"];
// Fichiers dont on ne reprend que QUELQUES clés (le reste ne sert pas au site) :
//   cand655 — la proposition de prix vue par le prestataire : « Camille te propose 8,00 € » (ce qu'IL reçoit), « Au lieu de 6,00 €. »
const ONLY = { "cand655_i18n.dart": ["ux655_offer_title_net", "ux655_offer_instead"] };
const LANGS = ["fr", "en", "es", "de", "it", "pt", "ko", "ja", "pl"];

/** Chaîne Dart entre guillemets doubles → texte (\" \\ \n \$ seulement : rien d'autre n'est utilisé dans ces fichiers). */
function unDart(s) {
  return s.replace(/\\(["\\n$'])/g, (_, c) => (c === "n" ? "\n" : c));
}

const all = Object.fromEntries(LANGS.map((l) => [l, {}]));
for (const f of FILES) {
  const p = join(APP, f);
  if (!existsSync(p)) { console.error(`absent : ${p}`); process.exit(2); }
  const src = readFileSync(p, "utf8");
  let lang = "";
  for (const line of src.split("\n")) {
    const L = /^\s*'([a-z]{2})':\s*<String,\s*String>\{/.exec(line);
    if (L) { lang = L[1]; continue; }
    const K = /^\s*'([a-z0-9_]+)':\s*"((?:[^"\\]|\\.)*)",?\s*$/.exec(line);
    if (ONLY[f]) {
      // Fichier repris en partie : seules les clés listées comptent (les autres lignes ne sont pas contrôlées).
      if (K && lang && ONLY[f].includes(K[1])) all[lang][K[1]] = unDart(K[2]);
      continue;
    }
    if (K && lang) {
      if (!all[lang]) { console.error(`langue inconnue ${lang} dans ${f}`); process.exit(2); }
      all[lang][K[1]] = unDart(K[2]);
    } else if (/^\s*'[a-z0-9_]+':/.test(line) && lang) {
      console.error(`ligne non lue dans ${f} : ${line.trim().slice(0, 90)}`);
      process.exit(2);
    }
  }
}
// Mêmes clés dans les 9 langues, mêmes variables {x} que le français.
const keys = Object.keys(all.fr);
const vars = (s) => (s.match(/\{[a-z]+\}/g) || []).sort().join(",");
for (const l of LANGS) {
  for (const k of keys) {
    if (typeof all[l][k] !== "string" || !all[l][k]) { console.error(`clé absente : ${l}.${k}`); process.exit(2); }
    if (vars(all[l][k]) !== vars(all.fr[k])) { console.error(`variables différentes : ${l}.${k}`); process.exit(2); }
  }
  if (Object.keys(all[l]).length !== keys.length) { console.error(`clés en trop en ${l}`); process.exit(2); }
}

const body = LANGS.map((l) => `  ${l}: {\n${keys.map((k) => `    ${k}: ${JSON.stringify(all[l][k])},`).join("\n")}\n  },`).join("\n");
const out = `// FICHIER GÉNÉRÉ — ne pas modifier à la main : \`node scripts/sync-app663.mjs\`.
// 663 (LEO, 12/12/2026) — textes du build 663 recopiés de l'app, mot pour mot (règle « app et web alignés ») :
// frontend/lib/localization/v565/form663_i18n.dart (formulaire de promenade, créneau), pawmap663_i18n.dart
// (refus « trop loin »), prix663_i18n.dart (proposition de prix), accueil663_i18n.dart (carte « N gardiens t'ont
// écrit »), cand655_i18n.dart (2 clés : proposition vue par le prestataire). ${keys.length} clés × ${LANGS.length} langues.
import type { Lang } from "./langs";

export const APP_663: Record<Lang, Record<string, string>> = {
${body}
};
`;
if (process.argv.includes("--check")) {
  const cur = existsSync(OUT) ? readFileSync(OUT, "utf8") : "";
  if (cur !== out) { console.error("app663.ts n'est plus à jour avec l'app : relance `node scripts/sync-app663.mjs`."); process.exit(1); }
  console.log(`app663.ts à jour : ${keys.length} clés × ${LANGS.length} langues.`);
} else {
  writeFileSync(OUT, out);
  console.log(`écrit ${OUT} : ${keys.length} clés × ${LANGS.length} langues.`);
}
