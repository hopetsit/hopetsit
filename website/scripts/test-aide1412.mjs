// 14/12/2026 (LEO) — l'aide « ? » de la carte : textes complets dans les 9 langues, aucun dessin recopié, hooks avant le
// retour anticipé, et les clés partagées (carte + app) qui existent partout.   node scripts/test-aide1412.mjs
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const ts = createRequire(import.meta.url)("typescript");
const read = (p) => readFileSync(join(root, "src", p), "utf8");
const load = (p) => { const m = { exports: {} }; new Function("exports", "require", "module", ts.transpileModule(read(p), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2019 } }).outputText)(m.exports, () => ({}), m); return m.exports; };
let n = 0; const ok = (t, f) => { f(); n++; console.log("ok -", t); };
const { HELP_1412 } = load("lib/i18n/help1412.ts");
const LANGS = ["fr", "en", "es", "de", "it", "pt", "pl", "ko", "ja"];
const modal = read("components/PawMapLegendModal.tsx");

ok("9 langues, mêmes clés, aucun texte vide ni laissé en français", () => {
  assert.deepEqual(Object.keys(HELP_1412).sort(), [...LANGS].sort());
  const keys = Object.keys(HELP_1412.fr).sort();
  for (const l of LANGS) {
    assert.deepEqual(Object.keys(HELP_1412[l]).sort(), keys, l);
    for (const k of keys) { assert.ok(HELP_1412[l][k].trim().length > 0, `${l}.${k}`); if (l !== "fr" && HELP_1412.fr[k].length > 20) assert.notEqual(HELP_1412[l][k], HELP_1412.fr[k], `${l}.${k} = français`); }
  }
});
ok("chaque texte écrit sert, chaque clé demandée existe", () => {
  const used = new Set([...modal.matchAll(/["'](\w+)["']/g)].map((m) => m[1]));
  for (const k of Object.keys(HELP_1412.fr)) assert.ok(used.has(k), `clé inutilisée : ${k}`);
});
ok("les clés partagées (carte, app) existent dans les 9 langues", () => {
  const keys = [...new Set([...modal.matchAll(/\bt\("([a-z0-9_]+)"\)/g)].map((m) => m[1]))];
  assert.ok(keys.length > 50);
  for (const l of LANGS) { const d = JSON.parse(read(`lib/i18n/generated/${l}.json`)); for (const k of keys) assert.ok(d[k], `${l}.${k}`); }
});
ok("phrases courtes : 170 caractères au plus", () => {
  for (const l of LANGS) for (const [k, v] of Object.entries(HELP_1412[l])) assert.ok(v.length <= 170, `${l}.${k} : ${v.length}`);
});
ok("plus aucun dessin ni mot périmé", () => {
  assert.doesNotMatch(modal, /RAIL_ICON|railHtml|memberClusterHtml|balade_60|legend_memo/);
  for (const l of LANGS) assert.doesNotMatch(Object.values(HELP_1412[l]).join(" "), /violet|turquoise|viola|purple|lila/i, l);
});
ok("les vrais composants de la carte, importés des deux côtés", () => {
  const map = read("app/(site)/map/page.tsx");
  for (const c of ["BarEditBtn", "BarTab", "CapsuleBtn", "FollowPillBody1412", "MainMapBtnBody1412", "SEE_FAMILIES_1412", "TopBtn2610", "WalkBadge"]) { assert.ok(modal.includes(c), c); assert.ok(map.includes(c), `carte : ${c}`); assert.ok(!map.includes(`function ${c}(`), `copie dans la carte : ${c}`); }
  // Chaque bouton de la barre de gauche de la carte : même couleur, même icône dans l'aide.
  for (const [, pal, icon] of map.matchAll(/pal: (JEWEL\.\w+), icon: "(\w+)", label: t\("\w+"\), on:/g)) assert.ok(modal.includes(`jewel(${pal}, "${icon}")`), `${pal} ${icon}`);
});
ok("tous les hooks avant « if (!open) return null »", () => {
  const body = modal.slice(modal.indexOf("export function PawMapLegendModal"));
  const after = body.slice(body.indexOf("  if (!open) return null;\n"));
  assert.doesNotMatch(after, /\buse(State|Effect|Ref|Memo|Callback|T)\(/);
});
ok("portraits d'exemple présents", () => { for (const f of ["aide_kathy", "aide_paul"]) assert.ok(existsSync(join(root, "public/pawmap", `${f}.svg`))); });
console.log(`\n${n}/${n} tests OK`);
