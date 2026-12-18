// 18/12/2026 (BOB) — MODE SOMBRE, dernier maillon : les couleurs posées en ligne par le code (constantes, conditions,
// dégradés calculés) que la construction ne peut pas lire. Chargé SEULEMENT quand le mode sombre est allumé. Même calcul
// que les feuilles de style (website/dark1812/colors.js). Revenir en clair remet chaque valeur d'origine.
import { darken, oklch } from "../../dark1812/colors";

type Kind = "t" | "b" | "l";
const PROPS: [string, Kind][] = [
  ["color", "t"], ["background-color", "b"], ["background-image", "b"], ["box-shadow", "l"],
  ["border-top-color", "l"], ["border-right-color", "l"], ["border-bottom-color", "l"], ["border-left-color", "l"],
];
const RGB = /rgba?\((\d+), (\d+), (\d+)(?:, ([\d.]+))?\)/g;
// Cartes Leaflet (tuiles et repères clairs), vidéos, et ce qui demande à rester tel quel.
const SKIP = ".leaflet-container, video, [data-theme-keep]";
const done = new Map<HTMLElement | SVGElement, Map<string, string>>();

/** Or et ambre pleins (boutons, médailles) : le fond reste, l'encre foncée aussi. */
const isGold = (r: number, g: number, b: number) => { const c = oklch([r, g, b]); return c.L > 0.72 && c.C > 0.11 && c.H > 55 && c.H < 105; };

function convert(value: string, kind: Kind): string | null {
  let changed = false;
  const out = value.replace(RGB, (m, r, g, b, a) => {
    const d = darken(kind, [+r, +g, +b], a === undefined ? 1 : +a);
    if (!d) return m;
    changed = true;
    return `rgba(${d.join(", ")}, ${a ?? 1})`;
  });
  return changed ? out : null;
}

function fix(el: HTMLElement) {
  if (el.closest(SKIP)) return;
  const kept = done.get(el) ?? new Map<string, string>();
  const bg = `${el.style.backgroundColor} ${el.style.backgroundImage}`;
  const gold = [...bg.matchAll(RGB)].some((m) => isGold(+m[1], +m[2], +m[3]));
  el.toggleAttribute("data-gold1812", gold);
  for (const [prop, kind] of PROPS) {
    const v = el.style.getPropertyValue(prop);
    if (!v || v.includes("var(") || (gold && kind !== "l")) continue;
    const dark = convert(v, kind);
    if (!dark) continue;
    kept.set(prop, v);
    el.style.setProperty(prop, dark, el.style.getPropertyPriority(prop));
  }
  // `background: linear-gradient(#FFEAC3, rgb(var(--z-…)))` : avec une variable dedans, le navigateur garde le texte tel quel.
  const raw = el.style.getPropertyValue("background");
  if (!gold && raw.includes("var(") && !kept.has("background")) {
    const dark = raw.replace(/(var\(--d\w-[^()]*\))|#([0-9a-f]{6})\b|rgba?\((\d+), (\d+), (\d+)\)/gi, (m, keep, hex, r, g, b) => {
      const d = keep ? null : darken("b", hex ? toRgb(m) : [+r, +g, +b]);
      return d ? `rgb(${d.join(", ")})` : m;
    });
    if (dark !== raw) { kept.set("background", raw); el.style.setProperty("background", dark); }
  }
  if (kept.size) done.set(el, kept);
}

const toRgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];
/** Petites icônes au trait (AppIcon…) ; jamais une illustration (Rex, logos). */
function fixIcon(svg: SVGElement) {
  if (svg.closest(SKIP) || svg.closest("[data-gold1812]") || svg.querySelectorAll("*").length > 10 || svg.getBoundingClientRect().width > 34) return;
  for (const n of [svg, ...svg.querySelectorAll<SVGElement>("*")]) for (const attr of ["stroke", "fill"]) {
    const v = n.getAttribute(attr);
    if (!v || !/^#[0-9a-f]{6}$/i.test(v)) continue;
    const d = darken("t", toRgb(v));
    if (!d) continue;
    const kept = done.get(n) ?? new Map<string, string>();
    kept.set(`@${attr}`, v);
    done.set(n, kept);
    n.setAttribute(attr, `rgb(${d.join(", ")})`);
  }
}

function sweep(root: ParentNode & Node) {
  if (root instanceof HTMLElement && root.hasAttribute("style")) fix(root);
  root.querySelectorAll<HTMLElement>("[style]").forEach((e) => { if (e instanceof HTMLElement) fix(e); });
  if (root instanceof SVGElement) { const s = root.closest("svg"); if (s) fixIcon(s); }
  root.querySelectorAll<SVGElement>("svg").forEach(fixIcon);
}

let watch: MutationObserver | null = null;
const OPTS = { childList: true, subtree: true, attributes: true, attributeFilter: ["style"] };

export function startDarkInline1812() {
  if (watch) return;
  sweep(document.body);
  watch = new MutationObserver((list) => {
    watch?.disconnect(); // nos propres écritures ne comptent pas
    for (const m of list) {
      if (m.type === "attributes") { if (m.target instanceof HTMLElement) fix(m.target); } else m.addedNodes.forEach((n) => { if (n instanceof HTMLElement || n instanceof SVGElement) sweep(n); });
    }
    for (const el of done.keys()) if (!el.isConnected) done.delete(el);
    watch?.observe(document.body, OPTS);
  });
  watch.observe(document.body, OPTS);
}

export function stopDarkInline1812() {
  watch?.disconnect();
  watch = null;
  for (const [el, kept] of done) for (const [prop, v] of kept) {
    if (prop[0] === "@") el.setAttribute(prop.slice(1), v);
    else el.style.setProperty(prop, v);
  }
  done.clear();
  document.querySelectorAll("[data-gold1812]").forEach((e) => e.removeAttribute("data-gold1812"));
}
