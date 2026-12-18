// 18/12/2026 — PawMap du site au niveau de l'app 667 : fond de carte recoloré, carte de nuit, textes nouveaux.
//   node scripts/test-pawmap667-site.mjs
// Le filtre SVG est rejoué en JS sur les couleurs OpenStreetMap ; on vérifie qu'elles tombent près de la palette de
// l'app (pawmap_style667.dart) et qu'aucune n'est grise (règle de Daniel, même seuil que test-zerogris1112).
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const here = path.dirname(fileURLToPath(import.meta.url));
const load = (rel) => ts.transpileModule(fs.readFileSync(path.join(here, "..", "src", "lib", rel), "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText;
const url = (js) => "data:text/javascript;base64," + Buffer.from(js).toString("base64");
const m = await import(url(load("mapTiles667.ts")));
const i = await import(url(load("i18n/pawmapSite667.ts")));

let n = 0;
const ok = (name, fn) => { fn(); n++; console.log("OK    " + name); };

const hex = (s) => [1, 3, 5].map((k) => parseInt(s.slice(k, k + 2), 16) / 255);
const toHex = (c) => "#" + c.map((v) => Math.round(Math.min(1, Math.max(0, v)) * 255).toString(16).padStart(2, "0")).join("");
const nums = (s) => s.trim().split(/\s+/).map(Number);
const table = (vals, x) => { const v = nums(vals); const n1 = v.length - 1; const k = Math.min(n1 - 1, Math.floor(x * n1)); const t = x * n1 - k; return v[k] + (v[k + 1] - v[k]) * t; };
const clamp = (v) => Math.min(1, Math.max(0, v));
function run(f, c) {
  const lum = 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2];
  const g = [table(f.r, lum), table(f.g, lum), table(f.b, lum)];
  const M = nums(f.hue);
  const c0 = [0, 1, 2].map((r) => clamp(M[r * 5] * c[0] + M[r * 5 + 1] * c[1] + M[r * 5 + 2] * c[2] + M[r * 5 + 4]));
  const ch = [table(f.hr, c0[0]), table(f.hg, c0[1]), table(f.hb, c0[2])];
  return [0, 1, 2].map((k) => clamp(g[k] + ch[k] - 0.5));
}
const dist = (a, b) => Math.max(...a.map((v, k) => Math.abs(v - b[k])));
function hsl(c) {
  const mx = Math.max(...c), mn = Math.min(...c), l = (mx + mn) / 2, d = mx - mn;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  let h = 0;
  if (d) h = mx === c[0] ? ((c[1] - c[2]) / d) % 6 : mx === c[1] ? (c[2] - c[0]) / d + 2 : (c[0] - c[1]) / d + 4;
  return { h: (h * 60 + 360) % 360, s, l };
}

// OpenStreetMap « Carto » → palette de l'app (jour / nuit) : fond, îlots, rues, textes.
const DAY = [["#f2efe9", "#f5e9da"], ["#e0dfdf", "#f1e2d0"], ["#ffffff", "#fffcf2"], ["#222222", "#7a5a43"]];
const NIGHT = [["#f2efe9", "#38241f"], ["#e0dfdf", "#301d18"], ["#ffffff", "#5c4036"], ["#222222", "#e0c1ad"]];

ok("jour : fond, îlots, rues et textes OSM tombent sur la palette de l'app (écart ≤ 4 %)", () => {
  for (const [a, b] of DAY) assert.ok(dist(run(m.TILE_FILTERS_667.day, hex(a)), hex(b)) <= 0.04, `${a} → ${toHex(run(m.TILE_FILTERS_667.day, hex(a)))} (attendu ${b})`);
});
ok("nuit : fond, îlots, rues et textes OSM tombent sur la palette de nuit (écart ≤ 4 %) ; rues plus claires que le fond", () => {
  for (const [a, b] of NIGHT) assert.ok(dist(run(m.TILE_FILTERS_667.night, hex(a)), hex(b)) <= 0.04, `${a} → ${toHex(run(m.TILE_FILTERS_667.night, hex(a)))} (attendu ${b})`);
  assert.ok(hsl(run(m.TILE_FILTERS_667.night, hex("#ffffff"))).l > hsl(run(m.TILE_FILTERS_667.night, hex("#f2efe9"))).l);
});
ok("parcs verts et eau bleue gardent leur teinte, jour et nuit", () => {
  for (const f of [m.TILE_FILTERS_667.day, m.TILE_FILTERS_667.night]) {
    const park = hsl(run(f, hex("#c8facc"))), water = hsl(run(f, hex("#aad3df")));
    assert.ok(park.h > 80 && park.h < 170, `parc ${park.h}`);
    assert.ok(water.h > 180 && water.h < 230, `eau ${water.h}`);
  }
});
ok("aucun gris : chaque couleur OSM courante sort teintée (saturation ≥ 0,25, ou teinte chaude ≥ 0,15)", () => {
  const osm = ["#f2efe9", "#e0dfdf", "#d9d0c9", "#c8facc", "#cdebb0", "#add19e", "#aad3df", "#ffffff", "#fcd6a4", "#f7fabf", "#e892a2", "#f9b29c", "#222222", "#888888", "#bbbbbb"];
  for (const f of [m.TILE_FILTERS_667.day, m.TILE_FILTERS_667.night]) for (const a of osm) {
    const c = hsl(run(f, hex(a)));
    const warm = c.h < 60 || c.h > 330;
    assert.ok(c.s >= 0.25 || (warm && c.s >= 0.15), `${a} → ${toHex(run(f, hex(a)))} s=${c.s.toFixed(2)} h=${c.h.toFixed(0)}`);
  }
});
ok("carte de nuit : Automatique = 20 h → 7 h, Jour et Nuit forcent", () => {
  const at = (h) => new Date(2026, 11, 18, h, 30);
  assert.equal(m.nightOn667("auto", at(19)), false); assert.equal(m.nightOn667("auto", at(20)), true);
  assert.equal(m.nightOn667("auto", at(6)), true); assert.equal(m.nightOn667("auto", at(7)), false);
  assert.equal(m.nightOn667("day", at(23)), false); assert.equal(m.nightOn667("night", at(12)), true);
});
ok("reprise de l'ancien réglage : « nuit » allumé → Nuit ; sinon Automatique ; un choix 667 gagne", () => {
  assert.equal(m.pickNight667(null, "1"), "night"); assert.equal(m.pickNight667(null, "0"), "auto"); assert.equal(m.pickNight667(null, null), "auto");
  assert.equal(m.pickNight667("day", "1"), "day"); assert.equal(m.pickNight667("bidon", null), "auto");
});
ok("classes : couche jour / nuit, jamais le satellite", () => {
  assert.equal(m.tileClass667(false), "hps-tiles667 hps-tiles667-day");
  assert.equal(m.tileClass667(true), "hps-tiles667 hps-tiles667-night");
  // Safari n'applique pas un filtre url() à la couche (taille nulle) : il doit être posé sur chaque tuile, jamais sur la couche seule.
  assert.match(m.TILES_CSS_667, /\.hps-tiles667-day img\.leaflet-tile\{filter:url\(#hps667-day\)\}/);
  assert.match(m.TILES_CSS_667, /\.hps-tiles667-night img\.leaflet-tile\{filter:url\(#hps667-night\)\}/);
  assert.doesNotMatch(m.TILES_CSS_667, /\.hps-tiles667-(day|night)\{/);
  // Fond de la carte à la couleur du sol recoloré, pour que le bord des tuiles ne se voie pas.
  assert.match(m.TILES_CSS_667, /\.leaflet-container:has\(\.hps-tiles667-night\)\{background-color:#33211c\}/);
  assert.match(m.TILES_CSS_667, /\.leaflet-container:has\(\.hps-tiles667-day\)\{background-color:#f1e3d2\}/);
});
ok("textes nouveaux : 9 langues complètes, anglais américain (8 PM / 7 AM)", () => {
  const langs = ["fr", "en", "es", "de", "it", "pt", "pl", "ko", "ja"];
  const keys = Object.keys(i.I18N_PAWMAP_SITE_667.fr);
  for (const l of langs) for (const k of keys) assert.ok(String(i.I18N_PAWMAP_SITE_667[l][k] || "").trim(), `${l}.${k}`);
  assert.match(i.nightText667("en", "auto_b"), /8 PM to 7 AM/);
  assert.equal(i.nightText667("xx", "title"), "Map colors");
});

console.log(`\n${n}/${n} tests OK`);
