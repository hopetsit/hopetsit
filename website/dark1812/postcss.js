// 18/12/2026 — MODE SOMBRE : greffon PostCSS, placé APRÈS tailwindcss. Réécrit les couleurs des feuilles (voir
// colors.js) puis ajoute un seul bloc html[data-theme="dark"] avec leurs valeurs sombres.
const { join } = require("node:path");
const { rewrite, darken } = require("./colors");
const { scan } = require("./inline");

const SRC = join(__dirname, "..", "src");
const KIND = [
  [/^(color|caret-color|-webkit-text-fill-color|text-decoration-color)$/, "t"],
  [/^(background|background-color|background-image|--tw-gradient-(from|to|via|stops)|--tw-ring-offset-color)$/, "b"],
  [/^(border|outline|box-shadow|column-rule|--tw-ring-color)/, "l"],
  // Variables des feuilles communes : le nom dit le rôle.
  [/^--.*(surface|tint|tile|quiet|cream|-bg|-soft)/, "b"],
  [/^--.*(line|border)/, "l"],
  [/^--.*placeholder$/, "t"],
];
const kindOf = (prop) => (KIND.find(([re]) => re.test(prop)) || [])[1];
// « 255 250 241 » ou « 253, 246, 238 » : composantes seules, utilisées dans rgb(var(--x) / …).
const TRIPLET = /^\s*(\d{1,3})(\s*,\s*|\s+)(\d{1,3})(?:\s*,\s*|\s+)(\d{1,3})\s*$/;

module.exports = () => ({
  postcssPlugin: "dark1812",
  Once(root, { result, Rule, Declaration }) {
    const defs = new Map();
    const triplets = [];
    root.walkDecls((d) => {
      if (d.parent.type === "rule" && /data-theme/.test(d.parent.selector)) return; // déjà écrit pour le sombre
      const kind = kindOf(d.prop);
      const t = /^--.*-(rgb|head|glow)$/.test(d.prop) && d.value.match(TRIPLET);
      if (t) { triplets.push(d); return; }
      if (kind && /#|rgb|var\(--/.test(d.value)) d.value = rewrite(d.value, kind, defs);
    });
    for (const d of triplets) {
      const [, r, sep, g, b] = d.value.match(TRIPLET);
      const dark = darken("b", [+r, +g, +b]);
      if (!dark) continue;
      const name = `--dr-${[r, g, b].join("-")}`;
      const s = sep.includes(",") ? ", " : " ";
      defs.set(name, dark.join(s));
      d.value = `var(${name}, ${[r, g, b].join(s)})`;
    }
    // Les styles en ligne : leurs variables sont écrites une seule fois, dans globals.css (repère ci-dessous).
    root.walkAtRules("dark1812-inline", (at) => {
      for (const [k, v] of scan(SRC)) defs.set(k, v);
      at.remove();
      result.messages.push({ type: "dir-dependency", plugin: "dark1812", dir: SRC, glob: "**/*.{ts,tsx}", parent: result.opts.from });
    });
    if (!defs.size) return;
    root.append(new Rule({
      selector: 'html[data-theme="dark"]',
      nodes: [...defs].sort().map(([prop, value]) => new Declaration({ prop, value })),
    }));
  },
});
module.exports.postcss = true;
