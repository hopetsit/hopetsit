// 18/12/2026 (NAV, refonte 668) — contrôles de l'en-tête commun, sans navigateur :
//   1. textes : nav668.ts complet dans les 9 langues, copies identiques à web668.ts, variables et marques intactes ;
//      clés existantes du site utilisées par l'en-tête présentes dans les 9 dictionnaires générés ;
//   2. liens AVANT → APRÈS : chaque lien de l'ancien en-tête (bureau + menu du téléphone) reste accessible, pour un
//      visiteur et les 3 rôles, dans les 9 langues, sur une page normale et sur les pages de la pub ;
//   3. aucun lien Google Maps, aucun lien vide ; le pied de page trouve toujours AD_PAGES_1011 / stayOnForm1011.
//   node scripts/test-nav668.mjs
// La vérification dans un vrai navigateur (liens réellement affichés, clavier, cloche, rôles) est rejouée par
// ~/hopetsit-social/preuves/web668/nav/nav668_playwright.py.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { SITE, LANGS, lib, comp } from "./hooks667.mjs";

const N = await lib("i18n/nav668.ts");
const W = await lib("i18n/web668.ts");
const M = await comp("nav668/model668.ts");
const S = await comp("nav668/stayOnForm668.ts");
const ts = createRequire(import.meta.url)(join(SITE, "node_modules", "typescript"));
let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };
const eq = (a, b, m) => { assert.deepEqual(a, b, m); n++; };

// ── 1. Textes ───────────────────────────────────────────────────────────────────────────────────────────────────────
const base = Object.keys(N.NAV668.fr).filter((k) => !/\.(one|few|many|other)$/.test(k));
const plurals = [...new Set(Object.keys(N.NAV668.fr).filter((k) => /\.(one|few|many|other)$/.test(k)).map((k) => k.replace(/\.(one|few|many|other)$/, "")))];
for (const l of LANGS) {
  const d = N.NAV668[l];
  ok(d, `langue absente : ${l}`);
  for (const k of base) ok(typeof d[k] === "string" && d[k].trim().length > 0, `${l} : clé manquante ou vide « ${k} »`);
  for (const p of plurals) {
    // Chaque catégorie que la langue utilise pour 0…200 doit exister (ou retomber sur « other » sans changer le sens).
    ok(d[`${p}.other`], `${l} : pluriel ${p}.other manquant`);
    const cats = new Set(Array.from({ length: 201 }, (_, i) => new Intl.PluralRules(l).select(i)));
    for (const c of cats) if (c !== "other") ok(d[`${p}.${c}`], `${l} : pluriel ${p}.${c} manquant`);
    for (const c of cats) { const s = d[`${p}.${c}`] || d[`${p}.other`]; ok(s.includes("{count}"), `${l} : {count} absent de ${p}.${c}`); }
  }
  for (const k of Object.keys(d)) ok(k in N.NAV668.fr || plurals.includes(k.replace(/\.(one|few|many|other)$/, "")), `${l} : clé inconnue du français « ${k} »`);
  // Copies de web668.ts : identiques, une par une.
  for (const k of N.NAV668_FROM_WEB668) eq(d[k], W.W668[l][k], `${l} : « ${k} » diffère de web668.ts`);
  // Marques jamais traduites.
  for (const k of ["x.pawpointsGuide", "x.myPawpoints"]) ok(d[k].includes("PawPoints"), `${l} : PawPoints traduit dans ${k}`);
}
// Pluriels rendus (polonais : 1 / 2 / 5 / 22).
eq(N.n668n("pl", "x.unread", 1), "1 nieprzeczytane powiadomienie", "pl 1");
eq(N.n668n("pl", "x.unread", 2), "2 nieprzeczytane powiadomienia", "pl 2");
eq(N.n668n("pl", "x.unread", 5), "5 nieprzeczytanych powiadomień", "pl 5");
eq(N.n668n("fr", "x.unread", 4), "4 notifications non lues", "fr 4");
eq(N.n668n("ja", "x.unread", 4), "未読の通知 4件", "ja 4");
// Clés déjà existantes du site lues par l'en-tête (useT) : présentes dans les 9 dictionnaires servis.
const SITE_KEYS = ["m586_publish", "family_title", "nav_pawmap", "bookings_title", "notif_mark_all_read", "dash_switch_confirm", "dash_switch_error"];
for (const l of LANGS) {
  const d = JSON.parse(readFileSync(join(SITE, "src", "lib", "i18n", "generated", `${l}.json`), "utf8"));
  for (const k of SITE_KEYS) ok(typeof d[k] === "string" && d[k].trim(), `${l} : clé du site « ${k} » absente`);
}
// Aucun texte en dur dans les composants de l'en-tête (lettres accentuées ou mots français entre balises JSX).
for (const f of ["Header668.tsx", "Account668.tsx", "Bell668.tsx", "Drawer668.tsx", "Lang668.tsx", "Offer668.tsx", "Parts668.tsx", "Disclosure668.tsx"]) {
  // Types retirés d'abord (TypeScript, JSX conservé) : « Promise<void> » n'est pas du texte affiché.
  const js = ts.transpileModule(readFileSync(join(SITE, "src", "components", "nav668", f), "utf8"), { compilerOptions: { jsx: ts.JsxEmit.Preserve, target: ts.ScriptTarget.ES2022, removeComments: true } }).outputText;
  const src = js.replace(/\/\/.*$/gm, "").replace(/\/\*[\s\S]*?\*\//g, "");
  const jsxText = [...src.matchAll(/>\s*([^<>{}\n]*[A-Za-zÀ-ÿ]{3,}[^<>{}\n]*)\s*</g)].map((x) => x[1].trim()).filter((x) => x && !/[(){}]|=>|&&|\|\|/.test(x)) // fragments de code (ternaires, flèches) exclus
    .filter((x) => !["Ho", "Pet", "Sit"].includes(x)); // la marque « HoPetSit » (logo), jamais traduite
  eq(jsxText, [], `${f} : texte en dur dans le JSX`);
}

// ── 2. Liens AVANT → APRÈS ─────────────────────────────────────────────────────────────────────────────────────────
// AVANT = l'en-tête remplacé (Header.tsx du 18/12 matin), reconstitué : bureau (4 liens + « Plus ») + menu du téléphone.
const OLD_PUBLISH = { fr: "/garde-animaux/paris", en: "/pet-sitting/new-york" };
function avant(lang, connected, path) {
  const ad = ["/demande", "/request"].includes(path);
  const out = [
    ["logo", "/"], ["nav_how", "/how-it-works"], ["nav_pricing", "/pricing"], ["nav_pawmap", connected ? "/map" : "/pawmap"],
    ["nav_faq", "/faq"], ["Plus › nav_contact", "/contact"],
  ];
  // 23/12/2026 (BOB, accord de Daniel : « Oui, raccourcis ») — « Plus › PawPoints » et « Plus › Boutique » ont quitté
  // l'en-tête : ils sont vérifiés plus bas dans le pied de page, présent sur toutes les pages.
  if (connected) out.push(["Prénom → Mon espace", "/dashboard"], ["Se déconnecter (bouton)", "logout"], ["téléphone › Réservations", "/bookings"]);
  else {
    if (OLD_PUBLISH[lang]) out.push(["Devenir gardien", "/signup"]);
    out.push(["Se connecter", "/login"]);
    out.push([OLD_PUBLISH[lang] ? "Publier ma demande" : "S'inscrire", ad ? "#publier" : OLD_PUBLISH[lang] || "/signup", "cta"]);
  }
  return out;
}
const t = (k) => k; // libellés sans importance ici : seuls les liens comptent
const covered = (href, after) => after.includes(href) || after.some((a) => a.split("?")[0] === href); // même page, rôle pré-choisi
const rows = [];
for (const lang of LANGS) {
  for (const role of [null, "owner", "sitter", "walker"]) {
    for (const path of ["/pricing", "/", "/demande", "/request"]) {
      const m = M.navModel668({ lang, role, pathname: path, t });
      const after = ["/", ...M.allHrefs668(m), ...(role ? ["logout", ...m.otherRoles.map((r) => `switch:${r}`)] : [])];
      for (const h of after) {
        ok(typeof h === "string" && h.length > 0, `lien vide (${lang}, ${role}, ${path})`);
        ok(!/google\.[a-z.]+\/maps|maps\.google|goo\.gl\/maps/i.test(h), `lien Google Maps : ${h}`);
      }
      eq(new Set(after).size, after.length, `doublon dans l'en-tête (${lang}, ${role}, ${path}) : ${after.join(" ")}`);
      for (const [label, href, kind] of avant(lang, !!role, path)) {
        // Seule exception voulue (BOB, 18/12) : sur l'accueil, « Publier » ramène au formulaire de la page (#publier)
        // au lieu d'aller sur /garde-animaux/paris (fr) ou /pet-sitting/new-york (en) — pages toujours liées ailleurs.
        const home = path === "/" && kind === "cta" && after.includes("#publier");
        ok(home || covered(href, after), `PERDU (${lang}, ${role || "visiteur"}, ${path}) : ${label} → ${href}`);
        if ((lang === "fr" && path !== "/request" && (!role || role === "owner")) || (lang === "de" && !role && path === "/pricing")) rows.push([lang, role || "visiteur", path, label, href, after.includes(href) ? href : home ? "#publier (formulaire de l'accueil, BOB 18/12)" : after.find((a) => a.split("?")[0] === href)]);
      }
      // Rôle : les deux autres, jamais le rôle actif.
      if (role) eq(m.otherRoles.length, 2, "2 rôles proposés"), ok(!m.otherRoles.includes(role), "rôle actif proposé");
      // Communauté : seulement connecté, seulement des pages web réelles.
      eq(m.community.map((i) => i.href), role ? ["/friends", "/family", "/pawpoints"] : [], `Communauté (${role})`);
      // Barre visiteur sous 1280 px : « Publier » = même destination que Découvrir › Publier ma demande ; connecté : rien.
      const pub = m.discover.find((i) => i.key === "publish");
      if (role) eq(m.publishBar, null, "barre connectée inchangée : pas de « Publier »");
      else {
        eq([m.publishBar.href, !!m.publishBar.stayOnForm], [pub.href, !!pub.stayOnForm], `Publier (barre) = Découvrir (${lang}, ${path})`);
        if (["/", "/demande", "/request"].includes(path)) eq([pub.href, pub.stayOnForm], ["#publier", true], `${path} : retour au formulaire`);
        else eq(pub.href, OLD_PUBLISH[lang] || "/posts/create", `${lang} ${path} : destination de Publier`);
      }
      // Visiteur : Proposer mes services = Gardien / Promeneur vers l'inscription existante.
      eq(m.offer.map((i) => i.href), role ? [] : ["/signup?role=sitter", "/signup?role=walker"], "Proposer mes services");
      // Télécharger l'app : un seul accès dans tout l'en-tête.
      eq(after.filter((h) => h === "/download").length, 1, "un seul accès « Télécharger l'app »");
    }
  }
}
// Pages de la pub : « Publier ma demande » ramène au formulaire (même comportement qu'avant).
const ad = M.navModel668({ lang: "fr", role: null, pathname: "/demande", t }).discover.find((i) => i.key === "publish");
eq([ad.href, ad.stayOnForm], ["#publier", true], "page de pub : #publier");
// Le pied de page importe toujours ces deux noms depuis ./Header.
const footer = readFileSync(join(SITE, "src", "components", "Footer.tsx"), "utf8");
// 23/12 — les 3 liens sortis de l'en-tête sont dans le pied de page : blocs fr et en + colonnes des 7 autres langues.
for (const h of ["/pawpoints-guide", "/boutique", "/villes"]) ok((footer.match(new RegExp(`href: "${h}"`, "g")) || []).length >= 3, `pied de page : ${h} dans les blocs fr, en et les colonnes`);
// Menu allégé : Découvrir = Comment ça marche, le service, Télécharger l'app ; plus de Boutique dans le modèle.
for (const lang of LANGS) {
  const mv = M.navModel668({ lang, role: null, pathname: "/pricing", t });
  eq(mv.discover.map((i) => i.key), ["how", "publish", "download"], `Découvrir allégé (${lang})`);
  ok(!("store" in mv), "plus de Boutique dans l'en-tête");
}
ok(/import \{ AD_PAGES_1011, stayOnForm1011 \} from "\.\/Header"/.test(footer), "Footer importe toujours ./Header");
const header = readFileSync(join(SITE, "src", "components", "Header.tsx"), "utf8");
ok(/export \{ AD_PAGES_1011, stayOnForm1011 \}/.test(header) && /export \{ Header668 as Header \}/.test(header), "Header.tsx réexporte Header, AD_PAGES_1011, stayOnForm1011");
eq(S.AD_PAGES_1011, ["/demande", "/request"], "AD_PAGES_1011 inchangé");
// Page courante.
ok(M.isCurrent668({ href: "/map", also: ["/pawmap", "/map"] }, "/pawmap"), "PawMap courant sur /pawmap");
ok(!M.isCurrent668({ href: "/" }, "/pricing"), "logo jamais « courant »");
ok(M.isCurrent668({ href: "/bookings", also: ["/invoices"] }, "/invoices"), "Réservations courant sur /invoices");

console.log("AVANT → APRÈS (extrait : fr visiteur et propriétaire, de visiteur ; le test couvre 9 langues × 4 profils × 3 pages) :");
for (const r of rows) console.log(`  ${r[0]} · ${r[1].padEnd(8)} · ${r[2].padEnd(9)} · ${r[3].padEnd(26)} ${r[4].padEnd(22)} → ${r[5]}`);
console.log(`test-nav668 : ${n} vérifications, 0 échec`);
