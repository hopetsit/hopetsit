// 11/12/2026 (LEO) — ordre de Daniel, mot pour mot : « c'est toute l'app sans gris, la couleur gris est
// interdite sur toute l'app et site web, mémorise ça ». Un beige ou un sable trop peu saturé COMPTE comme gris.
//   node scripts/test-zerogris1112.mjs            (sortie 0 = vert ; liste des fautes sinon)
// Le garde-fou relit tout website/src (hors lib/i18n/generated) et échoue sur :
//   1. une classe Tailwind de la famille grise (gray / slate / zinc / neutral / stone) ;
//   2. du noir ou du blanc à opacité (`bg-black/40`, `text-white/80`…) hors de la liste d'exceptions
//      ci-dessous, justifiée une par une (voile de modale, blanc sur couleur pleine…) ;
//   3. l'encre à faible opacité (`border-ink/5`, `bg-ink/10`, `text-ink/50`…) : sur fond clair elle redevient
//      un gris-beige — on passe par les jetons teintés (line / tint / ink-muted / ink-soft) ;
//   4. un hexadécimal neutre : écart max−min des canaux ≤ 8 (hors #fff et #000) ; un fond clair (canal le
//      plus bas ≥ 200) d'écart < 14 ; une bordure / un anneau / un texte atténué écrit en dur d'écart < 24 ;
//   5. un rgb()/rgba() neutre (écart ≤ 8, hors blanc pur) — ombres et voiles compris ;
//   6. et il contrôle la saturation des JETONS : tailwind.config.ts et les variables --chill-* / --z-*
//      (fonds ≥ 14, filets et teintes de pastille ≥ 24, texte atténué ≥ 24 et contraste ≥ 4,5:1).
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, dirname, relative } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const SRC = join(root, "src");

// ── Exceptions justifiées une par une : [fichier (relatif à src), classe exacte, raison] ──
// Toutes portent sur du BLANC à opacité posé sur une couleur pleine ou une photo (jamais sur fond clair),
// ou sur le voile sombre d'une vidéo / photo.
const EXCEPTIONS = [
  ["app/(site)/chat/page.tsx", "text-white/70", "heure et coches de MES bulles, sur le dégradé plein du rôle"],
  ["app/(site)/chat/page.tsx", "border-white/70", "carte « lieu » dans MA bulle (fond plein du rôle)"],
  ["app/(site)/chat/page.tsx", "bg-white/15", "carte « lieu » dans MA bulle (verre blanc sur fond plein du rôle)"],
  ["app/(site)/chat/page.tsx", "text-white/90", "texte de la carte « lieu » dans MA bulle (fond plein du rôle)"],
  ["app/(site)/chat/page.tsx", "text-white/85", "nom / heure dans MA bulle (fond plein du rôle)"],
  ["app/(site)/how-it-works/page.tsx", "bg-white/10", "pastille 🛰️ du bandeau PawFollow, fond violet plein"],
  ["app/(site)/how-it-works/page.tsx", "ring-white/15", "liseré de la même pastille, fond violet plein"],
  ["app/(site)/how-it-works/page.tsx", "text-white/80", "texte du bandeau PawFollow, fond violet plein (contraste 6,9:1)"],
  ["app/(site)/how-it-works/page.tsx", "text-white/90", "sous-titre du bandeau d'appel final, fond orange plein"],
  ["app/(site)/boutique/page.tsx", "text-white/60", "texte secondaire de la carte Paw Premium SOMBRE (noir et or)"],
  ["app/(site)/boutique/page.tsx", "from-white/20", "reflet en haut d'un bouton coloré (dégradé plein)"],
  ["app/(site)/boutique/page.tsx", "text-white/85", "texte de la carte Paw Premium sombre"],
  ["app/(site)/boutique/page.tsx", "bg-white/5", "pastilles de la carte Paw Premium sombre (verre sur noir chaud)"],
  ["app/(site)/boutique/page.tsx", "text-white/90", "liste des avantages, carte Paw Premium sombre"],
  ["app/(site)/boutique/page.tsx", "bg-white/10", "offre choisie, carte Paw Premium sombre"],
  ["app/(site)/boutique/page.tsx", "text-white/50", "prix barré, carte Paw Premium sombre (décoratif, doublé du vrai prix)"],
  ["app/(site)/pricing/page.tsx", "text-white/75", "texte de la carte Paw Premium sombre"],
  ["components/OwnerRequestsCard.tsx", "bg-white/15", "reflet en haut d'un bouton signature (dégradé plein du rôle)"],
  ["app/(site)/p/[type]/[id]/page.tsx", "bg-white/15", "reflet en haut des boutons signature (dégradé plein du rôle)"],
  ["components/MyVideoBlock0512.tsx", "bg-white/15", "reflet en haut des boutons signature (dégradé plein du rôle)"],
  ["components/ProviderLinkPage.tsx", "bg-white/15", "reflet en haut du bouton signature (dégradé plein du rôle)"],
  ["components/PoiMap.tsx", "from-white/25", "reflet en haut du bouton signature de la fiche lieu (dégradé plein)"],
  ["components/FriendsLiveMap.tsx", "bg-white/25", "bouton dans la bannière pleine du suivi en direct (fond coloré plein)"],
  ["components/FriendsLiveMap.tsx", "bg-white/40", "survol du même bouton (fond coloré plein)"],
  ["app/(site)/map/page.tsx", "bg-white/20", "bouton fermer de la bannière pleine PawFollow (fond violet plein)"],
  ["components/StoreBadges.tsx", "border-white/15", "liseré des badges App Store / Google Play (badge noir chaud officiel)"],
  ["components/StoreBadges.tsx", "text-white/80", "petite ligne « Télécharger dans » des badges sombres officiels"],
  ["components/PawMapHeroBadge.tsx", "border-white/70", "ondes blanches autour de la pastille PawMap (sur le dégradé plein)"],
];

// ── Maquette de Daniel, 13/12/2026 (« c'est lui », à reproduire EXACTEMENT) : le bouton « Balade en direct », et LUI SEUL.
// [fichier, valeur, raison]. Teintes posées sur le vert sombre du bouton, jamais sur un fond clair. Toute autre page
// qui écrirait ces valeurs reste refusée.
const MAQUETTE_1312 = [
  ["components/WalkButton664.tsx", "#A9B8AE", "maquette de Daniel, 13/12 : secondes du chrono"],
  ["components/WalkButton664.tsx", "#7E8F86", "maquette de Daniel, 13/12 : point hors ligne"],
  ["components/WalkButton664.tsx", "#F7F3EA", "maquette de Daniel, 13/12 : minutes du chrono"],
  ["components/WalkButton664.tsx", "rgb(0,0,0)", "maquette de Daniel, 13/12 : ombres du bouton (aucun aplat)"],
];

const files = [];
const walk = (d) => {
  for (const f of readdirSync(d)) {
    const p = join(d, f);
    if (p.includes(join("lib", "i18n", "generated"))) continue;
    if (statSync(p).isDirectory()) walk(p);
    else if (/\.(tsx?|css|mjs|js)$/.test(f)) files.push(p);
  }
};
walk(SRC);

const fails = [];
const fail = (f, line, msg) => fails.push(`${relative(SRC, f)}:${line}  ${msg}`);

const rgbOf = (h) => {
  h = h.replace("#", "");
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
};
const spread = (c) => Math.max(...c) - Math.min(...c);
const lum = ([r, g, b]) => {
  const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
};
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };

const GRAY_FAMILY = /\b(?:[a-z-]+:)*(?:bg|text|border(?:-[trblxy])?|ring|ring-offset|divide|from|via|to|fill|stroke|placeholder|outline|decoration|shadow|accent|caret)-(?:gray|slate|zinc|neutral|stone)-\d{2,3}\b/g;
const BW_ALPHA = /\b(?:[a-z-]+:)*((?:bg|text|border(?:-[trblxy])?|ring|ring-offset|divide|from|via|to|fill|stroke|placeholder|outline|decoration|shadow|accent|caret)-(?:black|white)\/(?:\d+|\[[0-9.]+\]))/g;
const INK_ALPHA = /\b(?:[a-z-]+:)*((?:bg|text|border(?:-[trblxy])?|ring|divide|from|via|to|outline|decoration|placeholder)-ink(?:-muted|-soft|-deep|-line)?\/(?:\d+|\[[0-9.]+\]))/g;
const HEX = /#([0-9a-fA-F]{6}|[0-9a-fA-F]{3})(?![0-9a-fA-F])/g;
const LINE_CLASS = /\b(?:border(?:-[trblxy])?|ring|divide|outline)-\[#([0-9a-fA-F]{3,6})\]/g;
const TEXT_CLASS = /\btext-\[#([0-9a-fA-F]{3,6})\]/g;
const RGB = /rgba?\(\s*(\d{1,3})[\s,_]+(\d{1,3})[\s,_]+(\d{1,3})/g;

const used = new Map();
const maquette = (rel, v) => { const ok = MAQUETTE_1312.find(([f, c]) => f === rel && c === v); if (ok) used.set(ok, true); return !!ok; };
for (const f of files) {
  const rel = relative(SRC, f);
  const lines = readFileSync(f, "utf8").split("\n");
  lines.forEach((l, i) => {
    const n = i + 1;
    // commentaires purs : ignorés (ils citent parfois l'ancienne couleur pour mémoire)
    const t = l.trim();
    if (t.startsWith("//") || t.startsWith("*") || t.startsWith("/*")) return;
    for (const m of l.matchAll(GRAY_FAMILY)) fail(f, n, `classe grise ${m[0]}`);
    for (const m of l.matchAll(BW_ALPHA)) {
      const ok = EXCEPTIONS.find(([ef, ec]) => ef === rel && ec === m[1]);
      if (ok) used.set(ok, true); else fail(f, n, `noir/blanc à opacité ${m[1]} (hors exceptions)`);
    }
    for (const m of l.matchAll(INK_ALPHA)) fail(f, n, `encre à faible opacité ${m[1]} → jeton teinté`);
    for (const m of l.matchAll(HEX)) {
      const c = rgbOf(m[1]); const s = spread(c); const H = m[1].toUpperCase();
      if (["FFFFFF", "FFF", "000000", "000"].includes(H)) continue;
      if (maquette(rel, `#${H}`)) continue;
      if (s <= 8) fail(f, n, `hexadécimal neutre #${H} (écart ${s})`);
      else if (Math.max(...c) >= 60 && Math.min(...c) < 200 && s < 24) fail(f, n, `ton moyen trop peu teinté #${H} (écart ${s} < 24 : filet, pastille ou texte atténué)`);
      else if (Math.min(...c) >= 200 && s < 14) fail(f, n, `fond clair trop peu teinté #${H} (écart ${s} < 14)`);
    }
    for (const m of l.matchAll(LINE_CLASS)) {
      const c = rgbOf(m[1]); const s = spread(c);
      if (Math.max(...c) >= 90 && s < 24) fail(f, n, `filet en dur trop peu teinté #${m[1]} (écart ${s} < 24)`);
    }
    for (const m of l.matchAll(TEXT_CLASS)) {
      const c = rgbOf(m[1]); const s = spread(c);
      if (Math.max(...c) >= 60 && Math.min(...c) < 200 && s < 24) fail(f, n, `texte atténué en dur trop peu teinté #${m[1]} (écart ${s} < 24)`);
    }
    for (const m of l.matchAll(RGB)) {
      const c = [m[1], m[2], m[3]].map(Number); const s = spread(c);
      if (c.every((v) => v === 255)) continue;
      if (maquette(rel, `rgb(${c.join(",")})`)) continue;
      if (s <= 8) fail(f, n, `rgb neutre rgb(${c.join(",")}) (écart ${s})`);
    }
  });
}
for (const e of [...EXCEPTIONS, ...MAQUETTE_1312]) if (!used.has(e)) fails.push(`exception devenue inutile (à retirer) : ${e[0]} ${e[1]}`);

// ── 6. Jetons ──
const cfg = readFileSync(join(root, "tailwind.config.ts"), "utf8");
const tok = (re, label) => { const m = cfg.match(re); if (!m) { fails.push(`jeton introuvable : ${label}`); return null; } return rgbOf(m[1]); };
const SURF = rgbOf("#FFF8F1");
const checks = [
  [tok(/ink:\s*\{\s*DEFAULT:\s*"#([0-9A-Fa-f]{6})"/, "ink"), 14, "ink (texte)", 7],
  [tok(/muted:\s*"#([0-9A-Fa-f]{6})"/, "ink.muted"), 24, "ink.muted (texte atténué)", 4.5],
  [tok(/soft:\s*"#([0-9A-Fa-f]{6})"/, "ink.soft"), 24, "ink.soft (texte atténué)", 4.5],
  [tok(/line:\s*"var\(--z-line,\s*#([0-9A-Fa-f]{6})\)"/, "ink.line"), 24, "ink.line (filet)", 0],
];
for (const [c, min, label, minContrast] of checks) {
  if (!c) continue;
  if (spread(c) < min) fails.push(`jeton ${label} trop peu teinté (écart ${spread(c)} < ${min})`);
  if (minContrast && contrast(c, SURF) < minContrast) fails.push(`jeton ${label} : contraste ${contrast(c, SURF).toFixed(2)} < ${minContrast} sur la surface crème`);
  if (minContrast && contrast(c, [255, 255, 255]) < minContrast) fails.push(`jeton ${label} : contraste < ${minContrast} sur blanc`);
}
const bd = cfg.match(/borderColor:\s*\{\s*DEFAULT:\s*"var\(--z-line,\s*#([0-9A-Fa-f]{6})\)"/);
if (!bd) fails.push("bordure par défaut : doit passer par var(--z-line, #…)"); else if (spread(rgbOf(bd[1])) < 24) fails.push(`bordure par défaut trop peu teintée #${bd[1]}`);
for (const m of cfg.matchAll(/var\(--z-([a-z-]+),\s*#([0-9A-Fa-f]{6})\)/g)) {
  const c = rgbOf(m[2]); const isLine = /^line/.test(m[1]); const isTint = /^tint(?!-soft)/.test(m[1]);
  const min = isLine || isTint ? 24 : 14;
  if (spread(c) < min) fails.push(`repli --z-${m[1]} #${m[2]} trop peu teinté (écart ${spread(c)} < ${min})`);
}

// variables CSS (--chill-* et --z-*), dans toutes les feuilles
for (const css of [join(SRC, "styles", "chill1112.css"), join(SRC, "styles", "zerogris1112.css"), join(SRC, "app", "globals.css")]) {
  const txt = readFileSync(css, "utf8");
  for (const m of txt.matchAll(/--((?:chill|z)-[a-z-]+):\s*#([0-9A-Fa-f]{6})/g)) {
    const name = m[1]; const c = rgbOf(m[2]); const s = spread(c);
    const min = /line|tint(?!-soft)/.test(name) ? 24 : /ink/.test(name) ? 24 : 14;
    if (s < min) fails.push(`${relative(SRC, css)} : --${name} #${m[2]} trop peu teinté (écart ${s} < ${min})`);
  }
  for (const m of txt.matchAll(/--((?:chill|z)-[a-z-]+):\s*(\d{1,3}),\s*(\d{1,3}),\s*(\d{1,3})/g)) {
    const c = [m[2], m[3], m[4]].map(Number);
    if (spread(c) < 14) fails.push(`${relative(SRC, css)} : --${m[1]} rgb(${c}) trop peu teinté`);
  }
}

if (fails.length) {
  console.error(`ZÉRO GRIS — ${fails.length} faute(s) :`);
  for (const x of fails) console.error("  ✗ " + x);
  process.exit(1);
}
console.log(`ZÉRO GRIS — OK : ${files.length} fichiers relus, ${EXCEPTIONS.length} exceptions justifiées + ${MAQUETTE_1312.length} teintes de la maquette du bouton Balade (toutes utilisées), jetons conformes.`);
