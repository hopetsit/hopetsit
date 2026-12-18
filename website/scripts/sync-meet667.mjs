// 667 (LEO, 17/12/2026) — RENCONTRE GRATUITE et SUPPLÉMENT PAR ANIMAL (xpet667_*) : mêmes mots que l'app, recopiés de frontend/lib/localization/v565/meet667_i18n.dart.
//   node scripts/sync-meet667.mjs          → réécrit src/lib/i18n/meet667.ts et xpet667.ts
//   node scripts/sync-meet667.mjs --check  → sortie 1 si le site n'est plus à jour avec l'app
// On corrige l'app, puis on relance ; jamais meet667.ts à la main. Les mots propres au site : src/lib/i18n/meetSite667.ts.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
const here = dirname(fileURLToPath(import.meta.url));
const IN = join(here, "..", "..", "frontend", "lib", "localization", "v565", "meet667_i18n.dart");
const OUT = join(here, "..", "src", "lib", "i18n");
const LANGS = ["fr", "en", "es", "de", "it", "pt", "ko", "ja", "pl"];
// Choix du lieu sur la carte et réservation « dans l'app » : propres à l'app.
const SKIP = /^meet667_(on_map|place_title|place_none|place_choose|place_safe_map|pay_note_owner|pay_note_provider|line|row_sub|met|l_price|after_booked.*)$/;
if (!existsSync(IN)) { console.log("app absente : rien à comparer"); process.exit(0); }
const all = Object.fromEntries(LANGS.map((l) => [l, {}]));
let lang = "";
// Une valeur peut tenir sur la ligne suivante : on recolle avant de lire.
const src = readFileSync(IN, "utf8").replace(/^(\s*'(?:meet|xpet)667_[a-z0-9_]+':)\s*\n\s*/gm, "$1 ");
for (const line of src.split("\n")) {
  const L = /^\s*'([a-z]{2})':\s*<String,\s*String>\{/.exec(line);
  if (L) { lang = L[1]; continue; }
  const K = /^\s*'((?:meet|xpet)667_[a-z0-9_]+)':\s*(?:"((?:[^"\\]|\\.)*)"|'((?:[^'\\]|\\.)*)'),?\s*(?:\/\/.*)?$/.exec(line);
  // « meet667_route » → « route » ; supplément par animal : « xpet667_line » → « xpet_line ».
  if (K && all[lang] && !SKIP.test(K[1])) all[lang][K[1].replace(/^meet667_/, "").replace(/^xpet667_/, "xpet_")] = (K[2] ?? K[3]).replace(/\\(["\\n$'])/g, (_, c) => (c === "n" ? "\n" : c));
}
const keys = Object.keys(all.fr);
const vars = (s) => (s.match(/\{[a-z]+\}/g) || []).sort().join(",");
const bad = LANGS.flatMap((l) => keys.filter((k) => !all[l][k] || vars(all[l][k]) !== vars(all.fr[k])).map((k) => `${l}.${k}`));
if (!keys.length || bad.length) { console.error(`textes absents ou variables différentes dans l'app : ${bad.join(", ")}`); process.exit(2); }
// Deux fichiers : la rencontre (chargée seulement quand elle s'affiche) et le supplément par animal (léger, sur les pages de prix).
const file = (name, what, ks) => `// FICHIER GÉNÉRÉ — ne pas modifier à la main : \`node scripts/sync-meet667.mjs\`.
// ${what} (667) : textes de l'app, mot pour mot. ${ks.length} clés × ${LANGS.length} langues.
import type { Lang } from "./langs";

export const ${name}: Record<Lang, Record<string, string>> = {
${LANGS.map((l) => `  ${l}: {\n${ks.map((k) => `    ${k}: ${JSON.stringify(all[l][k])},`).join("\n")}\n  },`).join("\n")}
};
`;
const isX = (k) => k.startsWith("xpet_") || k === "l_fee";
const files = [
  ["meet667.ts", file("MEET667", "Rencontre gratuite", keys.filter((k) => !isX(k))), keys.filter((k) => !isX(k)).length],
  ["xpet667.ts", file("XPET667", "Supplément par animal", keys.filter((k) => isX(k) || k === "l_total")), keys.filter(isX).length + 1],
];
for (const [f, out, n] of files) {
  const p = join(OUT, f);
  if (process.argv.includes("--check")) {
    if ((existsSync(p) ? readFileSync(p, "utf8") : "") !== out) { console.error(`${f} n'est plus à jour avec l'app : relance \`node scripts/sync-meet667.mjs\`.`); process.exit(1); }
    console.log(`${f} à jour : ${n} clés × ${LANGS.length} langues.`);
  } else { writeFileSync(p, out); console.log(`écrit ${f} : ${n} clés × ${LANGS.length} langues.`); }
}
