// 30/11/2026 (ZOE, cas Nisus) — 2 correctifs du site, sans navigateur :
//  1. la langue du COMPTE (e-mails, notifications) n'est écrite au chargement que sur un CHOIX enregistré,
//     jamais sur une langue devinée (navigateur, page verrouillée) ;
//  2. le fil « Annonces » (/posts) propose « Proposer mes services » (candidature) pour CETTE demande.
//   node scripts/test-zoe3011.mjs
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

const LANGS = ["fr", "en", "es", "de", "it", "pt", "ko", "ja", "pl"];
const isLang = (x) => LANGS.includes(String(x || ""));
const sync = await load(read("src/lib/i18n/localeSync3011.ts"));

await ok("choix enregistré → poussé au compte", () => {
  assert.equal(sync.localeToPushOnLoad("fr", isLang), "fr");
  assert.equal(sync.localeToPushOnLoad("pl", isLang), "pl");
});
await ok("aucun choix (navigateur polonais, Gmail, page verrouillée) → rien n'est écrit dans le compte", () => {
  for (const v of [null, undefined, "", "xx", "fr-FR"]) assert.equal(sync.localeToPushOnLoad(v, isLang), null, String(v));
});

const provider = read("src/lib/i18n/LanguageProvider.tsx");
await ok("LanguageProvider : au montage, plus de pushLocaleToBackend(initial)", () => {
  assert.ok(!/pushLocaleToBackend\(initial\)/.test(provider), "la langue devinée est encore poussée");
  assert.ok(/localeToPushOnLoad\(window\.localStorage\.getItem\(STORAGE_KEY\), isLang\)/.test(provider));
  assert.ok(/if \(explicit\) pushLocaleToBackend\(explicit\)/.test(provider));
});
await ok("LanguageProvider : le sélecteur (setLang) pousse toujours le choix", () => {
  const setLang = provider.slice(provider.indexOf("const setLang = useCallback"));
  assert.ok(/pushLocaleToBackend\(l\)/.test(setLang.slice(0, 2500)));
});
await ok("même clé de stockage que le sélecteur", () => {
  assert.ok(provider.includes(`const STORAGE_KEY = "${sync.LOCALE_STORAGE_KEY}"`));
});

const card = read("src/components/OwnerRequestsCard.tsx");
const fnSrc = card.slice(card.indexOf("export function onlyThisRequest3011"), card.indexOf("export function OwnerRequestsCard"));
const only = await load(fnSrc);
await ok("onlyThisRequest3011 : garde la seule demande de la carte", () => {
  const list = [{ id: "a" }, { id: "b" }, { id: "c" }];
  assert.deepEqual(only.onlyThisRequest3011(list, "b"), [{ id: "b" }]);
  assert.deepEqual(only.onlyThisRequest3011(list, undefined), list, "sans postId : toutes (PawMap, profil public)");
  assert.deepEqual(only.onlyThisRequest3011(list, "zzz"), [], "demande close : rien, « Contacter » reste");
});
await ok("OwnerRequestsCard filtre bien avec postId", () => {
  assert.ok(/const list = onlyThisRequest3011\(all, postId\)/.test(card));
  assert.ok(/\}, \[ownerId, postId\]\);/.test(card));
});

const feed = read("src/app/(site)/posts/page.tsx");
await ok("/posts : bloc prestataire = « Proposer mes services » sur CETTE demande, puis Contacter", () => {
  const i = feed.indexOf("Actions provider :"); // 05/12 : commentaire devenu « Actions provider : Proposer mes services + Contacter »
  const block = feed.slice(i, i + 1500);
  assert.ok(/<OwnerRequestsCard ownerId=\{ownerId\} postId=\{id\} \/>/.test(block));
  assert.ok(block.indexOf("OwnerRequestsCard") < block.indexOf("onClick={onContact}"));
  assert.ok(/import \{ OwnerRequestsCard \} from "@\/components\/OwnerRequestsCard";/.test(feed));
});

console.log(`\n${n} tests OK`);
