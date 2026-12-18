// 30/11/2026 (ZOE, test de bout en bout en production, 3 profils) — 5 correctifs du site, sans navigateur :
//  1. promeneur : « Proposer mes services » envoie la durée de la balade (sinon 400 en anglais à l'écran) ;
//  2. une garde publiée depuis l'app (« pet_sitting ») s'affiche « Garde à domicile », pas « pet_sitting » ni « · Rex » ;
//  3. photo des candidats : /applications/my renvoie avatar = { url }, le site affichait <img src="[object Object]"> ;
//  4. demande de promenade : « Choisis ton promeneur », « après la promenade » (pas « gardien », « garde »).
//   node scripts/test-zoe3011b.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const here = path.dirname(fileURLToPath(import.meta.url));
const read = (rel) => fs.readFileSync(path.join(here, "..", rel), "utf8");
const load = async (src) => {
  const js = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020, jsx: ts.JsxEmit.Preserve } }).outputText;
  return import("data:text/javascript;base64," + Buffer.from(js).toString("base64"));
};
let n = 0;
const ok = async (name, fn) => { await fn(); n++; console.log("OK    " + name); };
const LANGS = ["fr", "en", "es", "de", "it", "pt", "pl", "ko", "ja"];
const fnOf = (src, start, end) => src.slice(src.indexOf(start), src.indexOf(end, src.indexOf(start) + start.length));

const api = read("src/lib/api.ts");
const m1 = await load(fnOf(api, "export function walkDuration3011", "\n}\n") + "\n}\n");
await ok("walkDuration3011 : durée de la demande si valide, sinon 60", () => {
  assert.equal(m1.walkDuration3011(30), 30);
  assert.equal(m1.walkDuration3011(60), 60);
  assert.equal(m1.walkDuration3011(120), 120);
  for (const v of [undefined, null, 0, 7, 400, NaN, "x"]) assert.equal(m1.walkDuration3011(v), 60, String(v));
});
await ok("proposeMyServices : duration envoyée pour une promenade seulement", () => {
  const f = api.slice(api.indexOf("export async function proposeMyServices"));
  assert.ok(/serviceType === "dog_walking" \? \{ duration: walkDuration3011\(r\.walkDurationMinutes\) \}/.test(f.slice(0, 4000)));
});

const m3 = await load(fnOf(api, "export function avatarText3011", "\n}\n") + "\n}\n");
await ok("avatarText3011 : objet { url } → chaîne, vide → absent, chaîne gardée", () => {
  assert.equal(m3.avatarText3011({ name: "A", avatar: { url: "https://x/a.jpg", publicId: "p" } }).avatar, "https://x/a.jpg");
  assert.equal(m3.avatarText3011({ name: "A", avatar: { url: "", publicId: "" } }).avatar, undefined);
  assert.equal(m3.avatarText3011({ name: "A", avatar: "https://x/b.jpg" }).avatar, "https://x/b.jpg");
  assert.equal(m3.avatarText3011({ name: "A" }).avatar, undefined);
  assert.equal(m3.avatarText3011({ name: "A", avatar: { url: "u" } }).name, "A");
});
await ok("applicationProvider passe par avatarText3011 (gardien ET promeneur)", () => {
  const f = fnOf(api, "export function applicationProvider", "\n}\n");
  assert.ok(f.includes("avatarText3011(a.walker)") && f.includes("avatarText3011(a.sitter)"));
});

const d620src = read("src/lib/i18n/dates620.ts");
await ok("d620 : svc_pet_sitting = libellé de la garde à domicile, dans les 9 langues", async () => {
  const fn = fnOf(d620src, "export function d620", "\n}\n") + "\n}\n";
  const dict = {};
  for (const l of LANGS) dict[l] = { svc_house_sitting: "G-" + l };
  const m = await load(`const DATES620 = ${JSON.stringify(dict)};\n` + fn);
  for (const l of LANGS) assert.equal(m.d620(l, "svc_pet_sitting"), "G-" + l);
  assert.equal(m.d620("fr", "svc_house_sitting"), "G-fr");
});

const posts = read("src/app/(site)/posts/page.tsx");
await ok("fil /posts : pet_sitting → « Garde à domicile »", () => {
  assert.ok(/s === "house_sitting" \|\| s === "pet_sitting"\s*\? t\("posts_svc_house_sitting"\)/.test(posts));
});

const countKey = (src, key) => (src.match(new RegExp(`\\b${key}: "`, "g")) || []).length;
await ok("dash3110 : todo_choose_walk dans les 9 langues, sans « gardien » en français", () => {
  const s = read("src/lib/i18n/dash3110.ts");
  assert.equal(countKey(s, "todo_choose_walk"), 9);
  assert.equal(countKey(s, "todo_choose"), 9);
  assert.ok(s.includes('todo_choose_walk: "Choisis ton promeneur"'));
});
await ok("cand3110 : title_walk et g_escrow_walk dans les 9 langues, {name} conservé", () => {
  const s = read("src/lib/i18n/cand3110.ts");
  assert.equal(countKey(s, "title_walk"), 9);
  assert.equal(countKey(s, "g_escrow_walk"), 9);
  assert.equal((s.match(/g_escrow_walk: "[^"]*\{name\}/g) || []).length, 9);
  assert.ok(s.includes('title_walk: "Choisis ton promeneur et réserve"'));
});
await ok("tableau de bord et page candidats : libellés promenade branchés", () => {
  // 668 (18/12) — le tableau de bord refait (« À suivre », components/dash668/FollowUp668.tsx) n'a plus de ligne
  // « Choisis ton gardien / promeneur » : le statut vient de status664 avec le drapeau promenade, et ses textes à lui
  // (dash668.ts) sont neutres — jamais « gardien » pour une promenade.
  const dash = read("src/components/dash668/FollowUp668.tsx");
  assert.ok(/status664\(item, \{[^}]*walk: f\.walk/.test(dash), "le statut d'« À suivre » connaît la promenade");
  const d668 = read("src/lib/i18n/dash668.ts");
  assert.ok(!/gardien/i.test(d668), "dash668.ts : aucun « gardien » figé (textes neutres)");
  const cand = read("src/components/OwnerCandidatesPay3110.tsx");
  assert.equal((cand.match(/walkOnly \? "title_walk" : "title"/g) || []).length, 2);
  assert.ok(cand.includes('walkOnly ? "g_escrow_walk" : "g_escrow"'));
});

console.log(`\n${n}/${n} OK`);
