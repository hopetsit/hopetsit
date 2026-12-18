// 18/12/2026 (BOB, Daniel : « un petit logo dark mode on/off sur le site ») — MODE SOMBRE du site.
//
// Le site a plus de 200 couleurs (classes Tailwind, six feuilles CSS, styles en ligne). Au lieu de les reprendre à la
// main, chacune est calculée UNE fois, à la construction : `#FFE9DC` devient `var(--db-ffe9dc, #FFE9DC)`. La variable
// n'existe que sous html[data-theme="dark"] : en clair, c'est la couleur d'origine qui sert, au pixel près. Une couleur
// ajoutée demain par un agent aura donc sa version sombre toute seule.
//
// Trois familles, parce que la même teinte ne s'assombrit pas pareil selon son rôle :
//   b = fond (clair → brun foncé teinté), t = texte (foncé → crème, ou teinte claire), l = filet.
// Repères de l'app (frontend/lib/utils/design667.dart) : page #210702, carte #38160C, encre #FFEDE1, filet #5A2B1B.
// Jamais de gris : la saturation ne descend pas sous un plancher.
const PAGE = "#210702";

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const toLin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const toGam = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);

function oklch([r, g, b]) {
  const [R, G, B] = [r, g, b].map((v) => toLin(v / 255));
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
  const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
  const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const bb = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return { L, C: Math.hypot(a, bb), H: (Math.atan2(bb, a) * 180) / Math.PI };
}

function rgbOf({ L, C, H }) {
  for (let c = C; ; c -= 0.004) { // teinte hors de l'écran : on baisse la saturation, jamais la clarté
    const a = Math.max(c, 0) * Math.cos((H * Math.PI) / 180);
    const b = Math.max(c, 0) * Math.sin((H * Math.PI) / 180);
    const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
    const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
    const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
    const lin = [
      4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
      -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
      -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
    ];
    if (c <= 0 || lin.every((v) => v >= -0.0005 && v <= 1.0005)) return lin.map((v) => Math.round(clamp(toGam(clamp(v, 0, 1)), 0, 1) * 255));
  }
}

const BROWN = 40; // teinte du brun de la marque
/** Version sombre de [r,g,b] (alpha = transparence), ou null quand la couleur reste la même. */
function darken(kind, rgb, alpha = 1) {
  const { L, C, H } = oklch(rgb);
  const hue = C < 0.008 ? BROWN : H;
  const warm = hue > 10 && hue < 75;
  if (kind === "t") {
    if (L >= 0.8) return null; // texte déjà clair (sur un bouton plein)
    if (warm && C < 0.11) return rgbOf({ L: L < 0.31 ? 0.955 : L < 0.45 ? 0.86 : 0.81, C: L < 0.31 ? 0.026 : 0.055, H: 48 });
    return rgbOf({ L: 0.79, C: clamp(C, 0.06, 0.13), H: hue });
  }
  if (L < 0.8) {
    if (kind === "l" && L < 0.42) return rgbOf({ L: 0.62, C: clamp(C, 0.06, 0.12), H: hue });
    return null; // couleur pleine de la marque (bouton, pastille) : inchangée
  }
  // Crèmes et pêches : toujours le brun de la marque (un crème jaune assombri vire à l'olive) ; l'ambre garde sa chaleur.
  const h = hue > 10 && hue < 110 ? (C < 0.05 ? BROWN : Math.min(hue, 62)) : hue;
  if (alpha < 0.5 && C < 0.02) return null; // voile blanc posé sur une couleur pleine ou une photo
  if (kind === "b" && C > 0.11 && hue > 55 && hue < 105) return null; // or et ambre pleins
  if (kind === "l") return rgbOf({ L: 0.37 + (1 - L) * 0.6, C: clamp(0.055 + C * 0.4, 0.06, 0.1), H: h });
  return rgbOf({ L: 0.25 + (1 - L) * 0.75, C: clamp(0.045 + C * 0.45, 0.05, 0.085), H: h });
}

const hex = (rgb) => rgb.map((v) => v.toString(16).padStart(2, "0")).join("");
function parseHex(h) {
  const s = h.replace("#", "");
  const f = s.length < 6 ? [...s].map((c) => c + c).join("") : s;
  return { rgb: [0, 2, 4].map((i) => parseInt(f.slice(i, i + 2), 16)), alpha: f.length === 8 ? parseInt(f.slice(6), 16) / 255 : 1 };
}

const COLOR = /#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})\b|rgba?\(\s*(\d{1,3})(?:\s*,\s*|\s+)(\d{1,3})(?:\s*,\s*|\s+)(\d{1,3})\s*(?:[,/]\s*((?:[^()]|\([^()]*\))+))?\)/g;

/** Remplace les couleurs de `value` par leurs variables ; note dans `defs` celles qu'il faut définir en sombre. */
function rewrite(value, kind, defs) {
  // Jetons du profil (--k-action, --z-accent…) : pleins en fond de bouton, trop foncés en texte sur du brun. Utilisés en
  // TEXTE, ils cherchent d'abord leur version « -t », définie seulement en sombre (styles/dark1812.css).
  if (kind === "t") value = value.replace(/var\((--(?:k|hps|z)-[\w-]+)\)/g, "var($1-t, var($1))");
  return value.replace(COLOR, (m, r, g, b, a) => {
    const isHex = m[0] === "#";
    const { rgb, alpha } = isHex ? parseHex(m) : { rgb: [+r, +g, +b], alpha: a === undefined || Number.isNaN(Number(a)) ? 1 : Number(a) };
    const dark = darken(kind, rgb, alpha);
    if (!dark) return m;
    const name = `--d${kind}-${hex(rgb)}`;
    if (isHex && alpha === 1) { defs.set(name, `#${hex(dark)}`); return `var(${name}, ${m})`; }
    defs.set(`${name}c`, dark.join(" "));
    const al = isHex ? String(Math.round(alpha * 1000) / 1000) : a === undefined ? "1" : a.trim();
    return `rgb(var(${name}c, ${rgb.join(" ")}) / ${al})`;
  });
}

module.exports = { PAGE, darken, rewrite, parseHex, oklch, hex };
