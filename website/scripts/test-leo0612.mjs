// 06/12/2026 (LEO, lot site après le serveur 655) — signe vidéo unique, site aligné sur le serveur d'aujourd'hui :
// distanceKm655 prime sur notre calcul, ownerPriceFrom655 sur les épingles, échéance « payer plus tard », pluriels réels.
//   node scripts/test-leo0612.mjs
// Charge les vrais fichiers (ou la tranche exacte de api.ts concernée) : aucune copie de la logique ici.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const here = path.dirname(fileURLToPath(import.meta.url));
const read = (rel) => fs.readFileSync(path.join(here, "..", rel), "utf8");
const run = async (src) => {
  const js = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText;
  return import("data:text/javascript;base64," + Buffer.from(js).toString("base64"));
};
const load = (rel, stubs = "") => run(stubs + read(rel).replace(/^import .*$/gm, ""));
const slice = (src, from, to) => { const a = src.indexOf(from); const b = src.indexOf(to, a + 1); assert.ok(a >= 0 && b > a, `tranche introuvable : ${from}`); return src.slice(a, b); };
const LANGS = ["fr", "en", "es", "de", "it", "pt", "pl", "ko", "ja"];
let n = 0;
const ok = async (name, fn) => { await fn(); n++; console.log("OK    " + name); };

const rates = await load("src/lib/providerRates.ts");
globalThis.__ownerPays = rates.ownerPays0512;
const api = read("src/lib/api.ts");
const stubs = `type NearbyMember = any; type PublicProvider = any; type ServicePrices620 = any; const ownerPays0512 = (v: number, t?: boolean) => (globalThis as any).__ownerPays(v, t); const getStoredUser = () => null;\n`;
const fees = await run(stubs + "export " + slice(api, "function viewerSeesFees0512", "export function withFeesProvider0512") + slice(api, "export function withFeesProvider0512", "// v548"));
const cand = await load("src/lib/cand3110.ts", `const applicationId = (a) => String(a.id || a._id || ""); const applicationProvider = (a) => a.walker ? { role: "walker", who: a.walker } : { role: "sitter", who: a.sitter || null };\n`);
const t655 = await load("src/lib/i18n/v655.ts");

await ok("ownerPriceFrom655 prime sur notre calcul (même tarif de base), sinon calcul d'avant", () => {
  assert.equal(fees.owner655(25, 30), 30);
  assert.equal(fees.owner655(0, 30), null);
  assert.equal(fees.owner655(25, 0), null);
  assert.equal(fees.owner655(25, undefined), null);
  // épingle publique : la valeur du serveur est reprise telle quelle
  const p = { priceFrom: 1.5, priceAlt: null };
  assert.equal(fees.withFeesProvider0512(p, { priceFrom: 1.5, isTopSitter: true, ownerPriceFrom655: 1.74 }, true).priceFrom, 1.74);
  assert.equal(fees.withFeesProvider0512(p, { priceFrom: 1.5, isTopSitter: true }, true).priceFrom, rates.ownerPays0512(1.5, true)); // ancien serveur : notre calcul
  // le site a calculé un autre tarif que celui du serveur (pas de priceFrom serveur) : on n'applique pas sa valeur
  assert.equal(fees.withFeesProvider0512({ priceFrom: 20, priceAlt: null }, { ownerPriceFrom655: 99 }, true).priceFrom, 24);
  // un gardien / promeneur connecté voit le brut
  assert.equal(fees.withFeesProvider0512(p, { priceFrom: 1.5, ownerPriceFrom655: 1.73 }, false).priceFrom, 1.5);
  // membres de la carte connectée : la personne ET chacun de ses rôles
  const m = { priceFrom: 25, ownerPriceFrom655: 31, roles: [{ id: "a", role: "sitter", priceFrom: 25, ownerPriceFrom655: 31 }, { id: "b", role: "walker", priceFrom: 10, ownerPriceFrom655: 11.5, isTopWalker: true }, { id: "c", role: "owner", priceFrom: 0, ownerPriceFrom655: 0 }] };
  const o = fees.withFeesMember0512(m, true);
  assert.equal(o.priceFrom, 31); assert.equal(o.roles[0].priceFrom, 31); assert.equal(o.roles[1].priceFrom, 11.5); assert.equal(o.roles[2].priceFrom, 0);
  assert.equal(fees.withFeesMember0512({ priceFrom: 25 }, true).priceFrom, 30);
});

await ok("distanceKm655 du serveur prime ; sinon distance calculée ; jamais < 1 km", () => {
  const post = { lat: 48.8566, lng: 2.3522 };
  const at = { lat: 48.8566 + 3 / 111.32, lng: 2.3522 };
  assert.equal(cand.kmOf3110({ sitter: { location: at, distanceKm655: 7 } }, post), 7);
  assert.equal(cand.kmOf3110({ sitter: { location: at } }, post), 3);
  assert.equal(cand.kmOf3110({ sitter: { location: at, distanceKm655: null } }, post), 3);
  assert.equal(cand.kmOf3110({ walker: { location: { lat: null, lng: null }, distanceKm655: 2 } }, null), 2);
  assert.equal(cand.kmOf3110({ walker: { location: { lat: null, lng: null }, distanceKm655: null } }, post), null);
  assert.equal(cand.kmOf3110({ sitter: { distanceKm655: 0.4 } }, post), 1);
  // le tri suit la distance du serveur
  const list = [{ id: "x", sitter: { location: at, distanceKm655: 9 } }, { id: "y", sitter: { location: at, distanceKm655: 2 } }];
  assert.deepEqual(cand.sortCandidates3110(list, post).map((a) => a.id), ["y", "x"]);
});

await ok("textes du lot : 9 langues, {date} / {name} intacts, jamais vides", () => {
  for (const l of LANGS) {
    for (const k of ["vid_close", "pay_before", "pay_expected", "vid_play"]) assert.ok(t655.v655(l, k, { date: "D", name: "N" }).trim().length > 0, `${l}.${k}`);
    assert.ok(t655.v655(l, "pay_before", { date: "lun. 7 déc." }).includes("lun. 7 déc."), l);
    assert.ok(t655.v655(l, "pay_expected", { date: "X9" }).includes("X9"), l);
    assert.ok(t655.v655(l, "vid_play", { name: "Inès" }).includes("Inès"), l);
  }
});

await ok("pluriels réels : « 1 promeneur », « 1 membre autour de toi » (9 langues)", async () => {
  // translations.ts importe d'autres paquets : lu comme texte, bloc par langue (ordre du fichier).
  const src = read("src/lib/i18n/translations.ts");
  const starts = LANGS.map((l) => [l, src.search(new RegExp(`^  ${l}: \\{`, "m"))]).sort((x, y) => x[1] - y[1]);
  for (let i = 0; i < starts.length; i++) {
    const [l, from] = starts[i];
    assert.ok(from > 0, `bloc ${l}`);
    const block = src.slice(from, i + 1 < starts.length ? starts[i + 1][1] : src.length);
    for (const k of ["pawmap_public_sitters_1", "pawmap_public_walkers_1", "map_members_around_1"]) {
      const m = block.match(new RegExp(`\\b${k}: "([^"]+)"`));
      assert.ok(m && m[1].includes("1") && !m[1].includes("{count}"), `${l}.${k}`);
    }
    if (l === "fr") { assert.ok(block.includes('pawmap_public_walkers_1: "1 promeneur"')); assert.ok(block.includes('map_members_around_1: "1 membre autour de toi"')); }
  }
  for (const f of ["src/app/(site)/pawmap/page.tsx", "src/components/PublicPawMap.tsx", "src/app/(site)/map/page.tsx"]) {
    const s = read(f);
    const bare = s.match(/\{t\("(pawmap_public_(sitters|walkers)|map_members_around)"\)\.replace/g) || [];
    const guarded = s.match(/=== 1 \? t\("(pawmap_public_(sitters|walkers)|map_members_around)_1"\)/g) || [];
    assert.equal(bare.length, 0, f); assert.ok(guarded.length >= 1, f);
  }
});

await ok("signe vidéo unique : même composant partout, rien sur l'épingle, lecteur avec repère par endroit", () => {
  const v = read("src/components/V655.tsx");
  for (const w of ["map_video_lue", "search_video_lue", "cand_video_lue", "profil_video_lue"]) assert.ok(v.includes(`"${w}"`), w);
  for (const f of ["src/components/PublicPawMap.tsx", "src/app/(site)/search/page.tsx", "src/components/ProviderLinkPage.tsx", "src/components/OwnerCandidatesPay3110.tsx", "src/components/MyProfiles0512.tsx", "src/components/PoiMap.tsx"]) assert.ok(read(f).includes("<VideoDot0512"), f);
  // l'épingle (HTML de la carte) ne porte aucun signe vidéo
  assert.ok(!/video/i.test(slice(read("src/components/PublicPawMap.tsx"), "function memberIcon", "\n}\n")));
  assert.ok(!/video/i.test(read("src/lib/pawmap2610.ts")), "épingles de la carte connectée (pawmap2610) sans signe vidéo");
});

console.log(`\n${n}/5 OK`);
