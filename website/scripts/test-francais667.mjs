// 667 (LEO, 17/12/2026 — cas réel : deux Américains de Dallas ont lu du français sur le site) — GARDE-FOU DES LANGUES :
//   node scripts/test-francais667.mjs
// Cherche automatiquement ce qui resterait en français, en anglais britannique ou en euros dans une vue ANGLAISE :
//   1. textes anglais du site (translations.ts + tous les fichiers lib/i18n/*.ts) : mots ou accents français ; anglais
//      BRITANNIQUE (« colour », « favourite », « metres »…) ; « € » écrit en dur ;
//   2. texte français écrit en dur dans le code des pages (JSX, alert, messages d'erreur) hors des fichiers de langue et
//      hors des pages écrites en français (groupe (fr)) ;
//   3. « fr-FR » ou « en-GB » imposé à un format de date, d'heure ou de prix.
// Sortie 0 = vert ; sinon la liste des fautes, fichier et ligne.
import { createRequire } from "node:module";
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const SRC = join(here, "..", "src");
const I18N = join(SRC, "lib", "i18n");
const require = createRequire(import.meta.url);
const ts = require("typescript");
const LIST = process.argv.includes("--tout");

// ── Lecture d'un fichier TypeScript pur (et de ses imports) ──
const cache = new Map();
function loadTs(file) {
  if (cache.has(file)) return cache.get(file).exports;
  const out = ts.transpileModule(readFileSync(file, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.React }, fileName: file }).outputText;
  const mod = { exports: {} };
  cache.set(file, mod);
  const req = (spec) => {
    const base = spec.startsWith("@/") ? join(SRC, spec.slice(2)) : spec.startsWith(".") ? join(dirname(file), spec) : null;
    if (!base) return {};
    const f = [base, `${base}.ts`, `${base}.tsx`, `${base}.json`].find((p) => existsSync(p) && statSync(p).isFile());
    if (!f) return {};
    return f.endsWith(".json") ? JSON.parse(readFileSync(f, "utf8")) : loadTs(f);
  };
  new Function("exports", "require", "module", out)(mod.exports, req, mod);
  return mod.exports;
}

// ── Ce qui trahit du français / de l'anglais britannique ──
const FR_WORDS = /(^|[^\p{L}])(le|la|les|des|une|du|est|sont|pour|avec|sans|dans|sur|chez|ton|ta|tes|votre|vos|nous|vous|notre|mon|ma|mes|cette|ces|aux|qui|que|quand|déjà|très|aussi|être|avoir|aucun|aucune|encore|bientôt|jusqu|aujourd|demande|annonce|gardien|promeneur|propriétaire|réservation|paiement|animal de|erreur|chargement|connexion|envoyer|annuler|enregistrer|retour|fermer|payer|choisir|voir|impossible de|réessaie|réessayer)(?=[^\p{L}]|$)/iu;
const FR_STRICT = /(^|[^\p{L}])(les|des|une|est|sont|pour|avec|dans|chez|ton|tes|votre|vos|nous|vous|notre|mes|cette|aux|quand|déjà|très|aussi|aucun|aucune|encore|bientôt|aujourd|annonce|gardien|promeneur|propriétaire|réservation|paiement|erreur|chargement|connexion|envoyer|annuler|enregistrer|fermer|réessaie|réessayer)(?=[^\p{L}]|$)/iu;
const FR_ACCENT = /[àâçéèêëîïôùûœ]/i;
const OK_ACCENT = /\b(cafés?|résumés?|fiancée?s?|décor|crème|España|Español|Français|Português|Île-de-France|Düsseldorf|Zürich|Genève|Séoul|Nîmes|Orléans|Évian|Vélo|Hôtel|Élysées|Saint-\p{L}+)\b/giu;
const UK = /\b(colou?red?|colours?|favourites?|favour|neighbou?rs?|neighbourhoods?|centred?|centres|organis\w+|recognis\w+|realis\w+|customis\w+|personalis\w+|authoris\w+|apologis\w+|prioritis\w+|optimis(?:e|ed|ing|ation)|minimis\w+|cancelled|cancelling|travell\w+|licence|programme|cheque|metres?|kilomet?res?|litres?|honour|behaviour|postcode|whilst|enquir\w+|catalogue|tyre|pavement|rubbish|fortnight|cosy|grey|practis\w+|defence|learnt|spelt|dialled|labelled|modelling|jewellery|mum)\b/i;
const US_OK = /\b(colored|colore?d|neighbors?|neighborhoods?)\b/i;

const fails = [];
const langObj = (v) => v && typeof v === "object" && !Array.isArray(v) && "en" in v && "fr" in v;
const seen = new Set();
let texts = 0;
// Noms de marque et valeurs qui s'écrivent pareil partout ; citations volontaires d'un mot français.
const EN_OK = [/«\s?fr\s?»/];
function checkEn(where, key, en, fr) {
  if (typeof en !== "string" || !en.trim()) return;
  texts++;
  const plain = en.replace(OK_ACCENT, "").replace(/\{[^}]*\}/g, "").replace(/<[^>]+>/g, "").replace(/https?:\S+/g, "");
  if (EN_OK.some((r) => r.test(en))) return;
  if (FR_ACCENT.test(plain) || FR_STRICT.test(plain)) fails.push(`FRANÇAIS  ${where} › ${key} : ${en.slice(0, 110)}`);
  const uk = UK.exec(en);
  if (uk && !US_OK.test(uk[0])) fails.push(`BRITANNIQUE ${where} › ${key} : « ${uk[0]} » dans ${en.slice(0, 90)}`);
  if (/€|\bEUR\b/.test(en) && !/EUR\s*[·,]|\(EUR|EUR \//.test(en)) fails.push(`EURO EN DUR ${where} › ${key} : ${en.slice(0, 110)}`);
  if (typeof fr === "string" && en === fr && en.length > 14 && FR_WORDS.test(en)) fails.push(`NON TRADUIT ${where} › ${key} : ${en.slice(0, 110)}`);
}
function walkPair(where, key, en, fr) {
  if (typeof en === "string") return checkEn(where, key, en, fr);
  if (typeof en === "function") { try { const s = en("Rex", 2, 3, 4); if (typeof s === "string") checkEn(where, `${key}()`, s, null); } catch { /* signature particulière */ } return; }
  if (en && typeof en === "object") for (const k of Object.keys(en)) walkPair(where, `${key}.${k}`, en[k], fr && typeof fr === "object" ? fr[k] : undefined);
}
function walkAny(where, v, depth = 0, key = "") {
  if (!v || typeof v !== "object" || depth > 5 || seen.has(v)) return;
  seen.add(v);
  if (langObj(v)) { walkPair(where, key || "en", v.en, v.fr); return; }
  for (const k of Object.keys(v)) walkAny(where, v[k], depth + 1, key ? `${key}.${k}` : k);
}
// ── Exceptions justifiées une par une ──
const ALLOW = [
  [/^accueil1011\.ts .*Île-de-France|CityLinks\.tsx.*Île-de-France/, "nom propre de la région"],
  [/map_spot_type_food_cafe/, "« café » s'écrit ainsi en anglais américain"],
  [/^app\/\(site\)\/(alert|spot)\/\[id\]\//, "titre et description de partage servis par le serveur (référencement, travail de GUS) ; le corps de la page est traduit (Tx1011)"],
  [/^app\/\(site\)\/(download|pawpoints-guide)\//, "données structurées / titre de référencement de la page (travail de GUS)"],
  [/^app\/\(site\)\/pay\/done\//, "noms internes : seule leur présence est testée, l'écran affiche la table en 9 langues"],
  [/^components\/Footer\.tsx/, "liens de référencement vers des pages écrites dans leur langue (GUS), mêmes libellés partout"],
  [/cand_erreur_/, "étiquette de mesure, jamais affichée"],
  [/^components\/RootShell\.tsx.*promeneur de chien/, "mot-clé de référencement"],
  [/^lib\/api\.ts.*(Vétérinaires|Éducateurs|Hôtels pet-friendly)/, "repli interne : toute la carte affiche map_cat_* en 9 langues (PoiMap et /map)"],
  [/^lib\/chatSystem667\.ts/, "textes du SERVEUR à reconnaître pour les traduire"],
  [/^lib\/masked655\.ts/, "marqueur du serveur, remplacé dans la langue"],
];
const usedAllow = new Set();
const allowed = (line) => { const body = line.replace(/^[A-ZÇÉ ]+\s+/, ""); const i = ALLOW.findIndex(([r]) => r.test(body)); if (i >= 0) usedAllow.add(i); return i >= 0; };
// Pages légales : traduites par un juriste, hors de ce garde-fou (leur anglais est contrôlé à part).
for (const f of readdirSync(I18N).filter((x) => x.endsWith(".ts") && x !== "serverDicts.ts")) {
  // Les dictionnaires ne sont pas toujours exportés : on ajoute un accès au contenu du module.
  const file = join(I18N, f);
  let mod;
  try {
    const src = readFileSync(file, "utf8");
    const names = [...src.matchAll(/^(?:export\s+)?const\s+([A-Za-z0-9_$]+)\s*(?::[^=]+)?=/gm)].map((m) => m[1]);
    const out = ts.transpileModule(`${src}\nexport const __all667 = { ${names.join(", ")} };`, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }, fileName: file }).outputText;
    const m = { exports: {} };
    new Function("exports", "require", "module", out)(m.exports, (spec) => {
      const base = spec.startsWith("@/") ? join(SRC, spec.slice(2)) : spec.startsWith(".") ? join(dirname(file), spec) : null;
      const g = base && [base, `${base}.ts`, `${base}.tsx`].find((p) => existsSync(p) && statSync(p).isFile());
      return g ? loadTs(g) : {};
    }, m);
    mod = m.exports;
  } catch (e) { fails.push(`ILLISIBLE ${f} : ${String(e.message).slice(0, 100)}`); continue; }
  walkAny(f, mod.__all667);
}

// ── Le code des pages ──
const files = [];
const walk = (d) => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p); else if (/\.tsx?$/.test(f)) files.push(p); } };
walk(join(SRC, "app")); walk(join(SRC, "components")); walk(join(SRC, "lib"));
// Écrits en français exprès : pages du groupe (fr), composants qui ne servent QUE ces pages, contenus légaux, données.
const FR_ONLY = [/app\/\(fr\)\//, /app\/\((de|es|it|ja|ko|pl|pt)\)\//, /lib\/i18n\//, /lib\/legalContent/, /lib\/recruit-cities/, /components\/(Paris\w+|FrOwnerBlocks0711|CityDistricts3110|DeRheinRecruit|NycRecruit|UsLocalGuide|RecruitCityPage|OwnerCityPage|BlogPublishCta3110|CitySupplyProof|PetsitterCityPage)\.tsx$/, /app\/\(site\)\/(blog|imprint|remboursement)\//, /app\/sitemap|app\/robots/, /lib\/footerCities/];
let scanned = 0;
for (const f of files) {
  const rel = relative(SRC, f);
  const src = readFileSync(f, "utf8");
  const code = src.split("\n");
  if (!/app\/\((fr|de|es|it|ja|ko|pl|pt)\)\//.test(rel) && !/lib\/i18n\//.test(rel)) code.forEach((l, i) => {
    const c = l.replace(/\/\/.*$/, "").replace(/\/\*.*?\*\//g, "");
    if (/to(Locale(Date|Time)?String)\(\s*["'](fr|en-GB)/.test(c) || /(DateTimeFormat|NumberFormat)\(\s*["'](fr|en-GB)/.test(c) || /["']en-GB["']/.test(c)) if (!/isFrench\(lang\)/.test(c)) fails.push(`FORMAT IMPOSÉ ${rel}:${i + 1} : ${c.trim().slice(0, 110)}`);
  });
  if (FR_ONLY.some((r) => r.test(rel))) continue;
  scanned++;
  const sf = ts.createSourceFile(f, src, ts.ScriptTarget.Latest, true, f.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const inFrMap = (n) => { // valeur sous une clé « fr » d'un objet de langues, ou branche `lang === "fr" ? … : …`
    for (let p = n; p; p = p.parent) {
      if (ts.isPropertyAssignment(p)) { const k = p.name.getText(sf).replace(/["']/g, ""); if (/^(fr|de|es|it|pt|pl|ko|ja)$/.test(k)) return true; }
      if (ts.isConditionalExpression(p) && n.pos >= p.whenTrue.pos && n.end <= p.whenTrue.end && /["']fr["']|isFrench|\bfr\b/i.test(p.condition.getText(sf)) && !/!==/.test(p.condition.getText(sf))) return true;
      if (ts.isConditionalExpression(p) && n.pos >= p.whenFalse.pos && n.end <= p.whenFalse.end && /["']en["']|!==\s*["']fr["']/.test(p.condition.getText(sf))) return true;
      if (ts.isCaseClause(p) && /["']fr["']/.test(p.expression.getText(sf))) return true;
    }
    return false;
  };
  const visit = (n) => {
    let s = null;
    if (ts.isJsxText(n)) s = n.text;
    else if (ts.isStringLiteralLike(n) && !ts.isImportDeclaration(n.parent) && !ts.isExportDeclaration(n.parent)) s = n.text;
    else if (ts.isTemplateExpression(n)) s = [n.head.text, ...n.templateSpans.map((x) => x.literal.text)].join(" … ");
    if (s && s.trim().length > 2) {
      const t = s.replace(OK_ACCENT, "").trim();
      const attr = ts.isJsxAttribute(n.parent) ? n.parent.name.getText(sf) : "";
      const looks = (FR_ACCENT.test(t) && /\p{L}{3,}/u.test(t)) || (FR_STRICT.test(t) && /\s/.test(t));
      const tech = /^(className|style|d|src|href|data-[\w-]+|id|key|viewBox)$/.test(attr) || /[{}<>;=]|^\/|^https?:|\.(svg|png|jpg|css)\b/.test(t) || /trackSiteEvent|console\.|localStorage|searchParams|RegExp|new Error\(/.test(n.parent.getText(sf).slice(0, 60));
      // « 84 j » (jours abrégés en français) et les adresses d'exemple françaises échappent aux mots ci-dessus.
      const jours = ts.isTemplateExpression(n) && n.templateSpans.some((x) => /^ j(\b|$)/.test(x.literal.text));
      const rue = attr === "placeholder" && /\brue\b|exemple/i.test(t);
      if ((jours || rue) && !inFrMap(n)) fails.push(`FRANÇAIS EN DUR ${rel}:${sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1} : ${t.replace(/\s+/g, " ").slice(0, 110)}`);
      if (looks && !tech && !inFrMap(n)) fails.push(`FRANÇAIS EN DUR ${rel}:${sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1} : ${t.replace(/\s+/g, " ").slice(0, 110)}`);
    }
    ts.forEachChild(n, visit);
  };
  visit(sf);
}

const uniq = [...new Set(fails)].filter((x) => !allowed(x));
ALLOW.forEach(([r], i) => { if (!usedAllow.has(i)) uniq.push(`EXCEPTION INUTILE ${r} : à retirer de la liste`); });
if (uniq.length) {
  console.error(`LANGUES — ${uniq.length} faute(s) :`);
  for (const x of LIST ? uniq : uniq.slice(0, 60)) console.error("  " + x);
  process.exit(1);
}
console.log(`LANGUES — OK : ${texts} textes anglais relus (${readdirSync(I18N).filter((x) => x.endsWith(".ts")).length} fichiers), ${scanned} fichiers de pages, 0 français, 0 anglais britannique, 0 euro en dur, 0 format imposé.`);
