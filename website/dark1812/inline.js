// 18/12/2026 — MODE SOMBRE : les couleurs écrites en ligne dans les composants (`style={{ color: "#A82E06" }}`,
// `{ bg: "#FFEBDE", fg: "#A82E06" }`, `color="#c33110"`). Chargeur webpack : remplace la valeur par sa variable, sans
// toucher aux sources. La définition sombre est écrite par le greffon PostCSS, avec la même fonction `transform`.
const { readdirSync, readFileSync } = require("node:fs");
const { join } = require("node:path");
const { rewrite } = require("./colors");

// Le rôle d'une couleur se lit dans le nom de sa clé.
const KEYS = {
  t: "color|fg|ink|titleColor|iconColor|textColor|title|pillInk|lightInk",
  b: "background|backgroundColor|backgroundImage|bg|pale|tint|light|pill|glow|lightBg",
  l: "borderColor|borderTopColor|borderBottomColor|borderLeftColor|borderRightColor|border|borderTop|borderBottom|borderLeft|borderRight|ring|line|lightBorder",
};
const HAS = "(?:#[0-9a-fA-F]{3,8}|var\\(--)";
const RULES = Object.entries(KEYS).map(([kind, keys]) => [kind, new RegExp(`(\\b(?:${keys})\\s*:\\s*)(["'\`])([^"'\`\\n]*?${HAS}[^"'\`\\n]*?)\\2`, "g")]);
const JSX_COLOR = /(\scolor=)"(#[0-9a-fA-F]{3,8})"/g;

// Laissés tels quels : la carte (tuiles et repères clairs, couleurs lues par Leaflet), et tout ce qui n'est pas affiché
// dans une page (images de partage, métadonnées).
const SKIP = /(PoiMap|PublicPawMap|FriendsLiveMap|WalkLiveMap|MiniMapPick|CandidatesMap|Pins1910|mapTiles|pawmap|PawMap|MapRates|WalkButton664|PawJewel|GoldCoin|opengraph-image|twitter-image|ThemeToggle1812|StoreBadges|[\\/]map[\\/]page|i18n)/;

function transform(source, defs = new Map()) {
  let out = source;
  for (const [kind, re] of RULES) out = out.replace(re, (m, key, q, v) => `${key}${q}${rewrite(v, kind, defs)}${q}`);
  return out.replace(JSX_COLOR, (m, key, v) => `${key}"${rewrite(v, "t", defs)}"`);
}

function files(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = join(dir, e.name);
    return e.isDirectory() ? files(p) : /\.tsx?$/.test(e.name) && !SKIP.test(p) ? [p] : [];
  });
}

/** Toutes les variables dont les styles en ligne de src/ ont besoin. */
function scan(src) {
  const defs = new Map();
  for (const f of files(src)) transform(readFileSync(f, "utf8"), defs);
  return defs;
}

module.exports = function dark1812Loader(source) {
  return SKIP.test(this.resourcePath) ? source : transform(source);
};
module.exports.transform = transform;
module.exports.scan = scan;
module.exports.SKIP = SKIP;
