// 05/12/2026 (LEO, build 655) — présentation vidéo + « Tes profils » + prix frais compris partout (n°12).
//   node scripts/test-leo655.mjs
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

const video = await load("src/lib/video0512.ts");
const t = await load("src/lib/i18n/v655.ts");
const rates = await load("src/lib/providerRates.ts");
globalThis.__ownerPays = rates.ownerPays0512;
const api = read("src/lib/api.ts");
const stubs = `type NearbyMember = any; type PublicProvider = any; type ServicePrices620 = any; const pickCurrency667 = (...k: any[]) => String(k.find(Boolean) || "EUR").toUpperCase(); const money667 = (v: number, c: string) => v + " " + c; const ownerPays0512 = (v: number, t?: boolean) => (globalThis as any).__ownerPays(v, t); `;
const mkApi = async (env) => run(stubs + `const process = { env: { NODE_ENV: "${env}" } };\n` + "export " + slice(api, "type FeeAlt0512", "// v548") + slice(api, "/** https seulement", "export async function getMyPresentationVideo0512") + slice(api, "export type ProviderCard655", "export async function getFavorites0512"));
const prod = await mkApi("production");
const dev = await mkApi("development");
const prof = await run(stubs + "type ProfileEntry655 = any;\n" + slice(read("src/components/MyProfiles0512.tsx"), "const live =", "function money"));
const LANGS = ["fr", "en", "es", "de", "it", "pt", "pl", "ko", "ja"];
let n = 0;
const ok = async (name, fn) => { await fn(); n++; console.log("OK    " + name); };

await ok("vidéo avant l'envoi : format, 60 Mo, 30 s (tolérance 0,5 s)", () => {
  assert.equal(video.preCheck0512({ name: "a.mp4", type: "video/mp4", size: 5e6 }), null);
  assert.equal(video.preCheck0512({ name: "a.mov", type: "", size: 5e6 }), null);
  assert.equal(video.preCheck0512({ name: "a.jpg", type: "image/jpeg", size: 5e4 }).key, "err_format");
  assert.equal(video.preCheck0512({ name: "a.mp4", type: "video/mp4", size: 0 }).key, "err_format");
  assert.deepEqual(video.preCheck0512({ name: "a.mp4", type: "video/mp4", size: 61 * 1024 * 1024 }), { key: "err_local_big", vars: { mb: 61 } });
  assert.equal(video.durationCheck0512(30.4), null);
  assert.deepEqual(video.durationCheck0512(40), { key: "err_local_long", vars: { n: 40 } });
  assert.equal(video.durationCheck0512(null).key, "err_format");
});

await ok("vidéo : un message par code du serveur, « réessaie » seulement réseau / 5xx, VIDEO_DISABLED masque le bloc", () => {
  const P = video.uploadErrPlan0512;
  assert.equal(P("VIDEO_REQUIRED", 400).key, "err_required");
  assert.equal(P("VIDEO_FORMAT", 415).key, "err_format");
  assert.deepEqual(P("VIDEO_TOO_LARGE", 413, { maxMb: 60 }), { key: "err_big", vars: { mb: 60 } });
  assert.deepEqual(P("VIDEO_TOO_LONG", 422, { maxSec: 30 }), { key: "err_long", vars: { n: 30 } });
  assert.equal(P("VIDEO_DISABLED", 404).hide, true);
  assert.equal(P("VIDEO_RATE", 429).key, "err_rate");
  assert.equal(P("USER_NOT_FOUND", 404).key, "err_user");
  assert.deepEqual(P("VIDEO_UPLOAD_FAILED", 503), { key: "err_failed", retry: true });
  assert.equal(P("", 0).key, "err_net"); assert.equal(P("", 0).retry, true);
  assert.equal(P("", 500).retry, true);
  const R = video.reportPlan0512;
  assert.deepEqual(R(true, false, "", 201), { key: "vid_report_ok", done: true });
  assert.equal(R(true, true, "", 200).key, "vid_report_already");
  assert.equal(R(false, false, "VIDEO_REPORT_SELF", 400).key, "vid_report_self");
  assert.equal(R(false, false, "VIDEO_NOT_FOUND", 404).key, "vid_report_gone");
  assert.equal(R(false, false, "VIDEO_DISABLED", 404).key, "vid_report_gone");
  assert.deepEqual(R(false, false, "VIDEO_REPORT_INVALID", 400), { key: "vid_report_err", done: false });
});

await ok("textes 655 : 9 langues, mêmes clés que le français, variables intactes, jamais vides", () => {
  const fr = t.V655.fr; const keys = Object.keys(fr).sort();
  assert.ok(keys.length >= 60);
  for (const L of LANGS) {
    assert.deepEqual(Object.keys(t.V655[L]).sort(), keys, L);
    for (const k of keys) {
      const vars = (s) => (s.match(/\{\w+\}/g) || []).sort().join(",");
      assert.equal(vars(t.V655[L][k]), vars(fr[k]), `${L}.${k}`);
      assert.ok(t.V655[L][k].trim().length > 0, `${L}.${k} vide`);
    }
  }
  assert.equal(t.v655("ja", "vid_play", { name: "Léa" }).includes("Léa"), true);
  assert.equal(t.v655("xx", "vid_badge"), fr.vid_badge);
});

await ok("url de vidéo : en production le stockage Cloudinary seulement (localhost et autres sites refusés), mp4 lu proprement", () => {
  const C = "https://res.cloudinary.com/knciqtl6/video/upload/v1/presentation_videos_655/x.mp4";
  const v = { url: C, thumbUrl: "javascript:alert(1)", durationSec: 6.4, status: "hidden", hiddenReason: "x" };
  assert.deepEqual(prod.videoOf0512({ presentationVideo655: v }), { url: C, thumbUrl: "", durationSec: 6, uploadedAt: null, status: "hidden", hiddenReason: "x" });
  // 05/12 (ZOE) — une autre adresse https n'est pas lue en production (seul le stockage du serveur l'est).
  assert.equal(prod.videoOf0512({ presentationVideo655: { url: "https://cdn.x/v.mp4" } }), null);
  assert.equal(prod.videoOf0512({ presentationVideo655: { url: "https://res.cloudinary.com.evil.com/v.mp4" } }), null);
  assert.equal(dev.videoOf0512({ presentationVideo655: { url: "https://cdn.x/v.mp4" } }).url, "https://cdn.x/v.mp4");
  assert.equal(prod.videoOf0512({ presentationVideo655: { url: "http://localhost:8796/v.mp4" } }), null);
  assert.equal(prod.videoOf0512({ presentationVideo655: { url: "http://evil.com/v.mp4" } }), null);
  assert.equal(dev.videoOf0512({ presentationVideo655: { url: "http://localhost:8796/v.mp4" } }).url, "http://localhost:8796/v.mp4");
  assert.equal(dev.videoOf0512({ presentationVideo655: { url: "http://evil.com/v.mp4" } }), null);
  assert.equal(prod.videoOf0512({}), null); assert.equal(prod.videoOf0512(null), null);
});

await ok("préférés / vus : lecture tolérante, prix « à venir » = null, profilePath vérifié", () => {
  const raw = { favorites: [
    { providerId: "u1", providerRole: "sitter", addedAt: "2026-12-05T10:00:00Z", provider: { id: "u1", role: "sitter", name: "Léa M.", firstName: "Léa", avatar: { url: "https://x/a.jpg" }, rating: 4.9, profilePath: "/p/sitter/u1" }, candidacies: [{ applicationId: "a1", postId: "p1", total: null, currency: "eur", status: "pending" }] },
    { providerId: "u2", providerRole: "walker", provider: { profilePath: "javascript:x" } },
    { providerId: "", providerRole: "sitter" }, { providerId: "u3", providerRole: "admin" }, null,
  ] };
  const f = prod.parseFavorites655(raw);
  assert.equal(f.length, 2);
  assert.equal(f[0].candidacies[0].total, null); assert.equal(f[0].candidacies[0].currency, "EUR");
  assert.equal(f[0].at, "2026-12-05T10:00:00Z"); assert.equal(f[0].provider.avatar, "https://x/a.jpg");
  assert.equal(f[1].provider.profilePath, "/p/walker/u2");
  assert.deepEqual(prod.parseFavorites655({}), []); assert.deepEqual(prod.parseViewed655({ viewed: "x" }), []);
  assert.equal(prod.parseViewed655({ viewed: [{ providerId: "u9", providerRole: "sitter", viewedAt: "t" }] })[0].at, "t");
});

await ok("« Tes profils » : candidature en cours → sa fiche dans la demande ; sinon le profil", () => {
  const e = (c, p) => ({ providerId: "u1", providerRole: "sitter", provider: p, candidacies: c });
  assert.equal(prof.hrefOf0512(e([{ applicationId: "a1", status: "pending" }], null)), "/application/a1?from=profils");
  assert.equal(prof.hrefOf0512(e([{ applicationId: "a1", status: "rejected" }, { applicationId: "a2", status: "accepted" }], null)), "/application/a2?from=profils");
  assert.equal(prof.hrefOf0512(e([{ applicationId: "a1", status: "rejected" }], { profilePath: "/p/sitter/u1" })), "/p/sitter/u1");
  assert.equal(prof.hrefOf0512(e([], null)), "/p/sitter/u1");
});

await ok("n°12 : un propriétaire / visiteur voit le prix frais compris (20 %, Top 15 %), un prestataire le brut", () => {
  const m = { priceFrom: 25, priceAlt: { amount: 150, unit: "week" }, prices: { house_sitting: { amount: 25, unit: "day" }, walk: { amount: 0, unit: "x" } }, roles: [{ priceFrom: 20 }, { priceFrom: 10, isTopWalker: true }] };
  const o = prod.withFeesMember0512(m, true);
  assert.equal(o.priceFrom, 30); assert.equal(o.priceAlt.amount, 180); assert.equal(o.prices.house_sitting.amount, 30); assert.equal(o.prices.walk.amount, 0);
  assert.equal(o.roles[0].priceFrom, 24); assert.equal(o.roles[1].priceFrom, 11.5);
  assert.deepEqual(prod.withFeesMember0512(m, false), m);
  assert.equal(prod.withFeesMember0512({ ...m, isTopSitter: true }, true).priceFrom, 28.75);
  assert.equal(prod.withFeesProvider0512({ priceFrom: 20, priceAlt: null }, {}, true).priceFrom, 24);
  assert.equal(prod.withFeesProvider0512({ priceFrom: null, priceAlt: null }, {}, true).priceFrom, null);
  assert.equal(prod.withFeesProvider0512({ priceFrom: 20 }, {}, false).priceFrom, 20);
});

await ok("retouches BOB : pluriel réel (« 1 propriétaire cherche » / « 5 … cherchent »), « Nouveau » et médiane frais compris, 9 langues", async () => {
  const dash = await load("src/lib/i18n/dash3110.ts");
  for (const l of LANGS) {
    const one = dash.dz(l, "nearby_sub_1", { n: 1 }), five = dash.dz(l, "nearby_sub_n", { n: 5 });
    assert.ok(!/\(s\)|\(e\)|\(n\)|\(i\)|\(es\)/.test(one + five), `${l} : « (s) » restant`);
    assert.ok(five.includes("5") && one.includes("1"), `${l} : nombre absent`);
    assert.ok(t.v655(l, "row_new") && t.v655(l, "row_new") !== "row_new", `${l} : row_new`);
  }
  assert.ok(dash.dz("fr", "nearby_sub_1", { n: 1 }).includes("1 propriétaire cherche"));
  assert.ok(dash.dz("fr", "nearby_sub_n", { n: 5 }).includes("5 propriétaires cherchent"));
  const src = read("src/lib/i18n/dash3110.ts");
  assert.ok(!/\w\(s\)/.test(src), "« (s) » dans dash3110.ts");
  const city = read("src/components/OwnerCityPage.tsx");
  const fees = await run(`const pickCurrency667 = (...k: any[]) => String(k.find(Boolean) || "EUR").toUpperCase(); const money667 = (v: number, c: string) => v + " " + c; const ownerPays0512 = (v: number, t?: boolean) => (globalThis as any).__ownerPays(v, t);\n` + "export " + slice(city, "const MEDIAN_0512", "\nexport ") + "\nexport { feesIncl0512 };");
  for (const l of LANGS) assert.ok(fees.MEDIAN_0512[l] && fees.MEDIAN_0512[l].head.includes("{city}"), `médiane ${l}`);
  assert.equal(fees.feesIncl0512("19 €", "fr").replace(/\s/g, " "), "22,80 €");
  assert.equal(fees.feesIncl0512("10 €", "fr").replace(/\s/g, " "), "12 €");
  assert.equal(fees.feesIncl0512("$60", "en"), "$72");
  assert.equal(fees.feesIncl0512("$15", "en"), "$18");
});

console.log(`\n${n}/8 OK`);
