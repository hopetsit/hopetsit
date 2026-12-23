// 18/12/2026 (HOME, refonte « Web 668 ») — contrôles du HAUT de l'accueil (maquette 01).
//   node scripts/test-home668.mjs                          → contrôles du dépôt (textes, H1, mesure, liens)
//   node scripts/test-home668.mjs http://localhost:3182    → + page rendue par le serveur : 1 seul H1, liens et sections AVANT → APRÈS
// Sortie 0 = vert. Aucun appel à la production.
//   1. home668.ts : 9 langues (fr en es de it pt ko ja pl), mêmes clés, aucune vide, variables gardées ;
//      les clés de web668.ts employées par le haut de page existent dans les 9 langues ;
//      aucune promesse interdite (« tous vérifiés », revenus, chiffres inventés).
//   2. UN SEUL <h1> : dans Hero668.tsx ; aucun dans page.tsx ni ParisHeroForm.tsx.
//   3. Mesure : chaque repère trackSiteEvent / once1011 d'AVANT (accueil + formulaire) est toujours dans le code.
//   4. Liens d'AVANT (relevé du 18/12 sur l'accueil fr, 73 adresses) toujours dans la page ; sections d'AVANT toujours là.
import { readFileSync, existsSync, statSync } from "node:fs";
import { join } from "node:path";
import { SITE, LANGS, lib } from "./hooks667.mjs";

let bad = 0;
const fail = (m) => { bad++; console.error("ECHEC —", m); };
const ok = (m) => console.log("ok —", m);
const src = (p) => readFileSync(join(SITE, "src", p), "utf8");

// ── 1. Textes ──
const { HOME668_TEXTS, texts668 } = await lib("i18n/home668.ts");
const { W668 } = await lib("i18n/web668.ts");
const ref = Object.keys(HOME668_TEXTS.fr).sort();
for (const l of LANGS) {
  const d = HOME668_TEXTS[l];
  if (!d) { fail(`home668 : langue absente ${l}`); continue; }
  const keys = Object.keys(d).sort();
  const miss = ref.filter((k) => !keys.includes(k)), extra = keys.filter((k) => !ref.includes(k));
  const empty = keys.filter((k) => !String(d[k]).trim());
  const vars = ref.filter((k) => (HOME668_TEXTS.fr[k].match(/\{\w+\}/g) || []).join() !== (String(d[k] || "").match(/\{\w+\}/g) || []).join());
  if (miss.length || extra.length || empty.length || vars.length) fail(`home668 ${l} : ${JSON.stringify({ miss, extra, empty, vars })}`);
  const t = texts668(l);
  const flat = JSON.stringify(t);
  if (/"[a-z]+\.[a-zA-Z.]+"/.test(flat.replace(/"(services|animals)":/g, ""))) fail(`texts668(${l}) : une clé brute s'affiche ${flat.match(/"[a-z]+\.[a-zA-Z.]+"/)}`);
}
ok(`home668.ts : ${LANGS.length} langues × ${ref.length} clés`);
const used = new Set();
for (const f of ["components/home668/Hero668.tsx", "lib/i18n/home668.ts"]) {
  for (const m of src(f).matchAll(/w668\(lang, "([a-zA-Z.]+)"/g)) used.add(m[1]);
  for (const m of src(f).matchAll(/\bw\("([a-zA-Z.]+)"\)/g)) used.add(m[1]);
}
for (const k of used) for (const l of LANGS) if (!W668[l] || !String(W668[l][k] || "").trim()) fail(`web668 ${l} : clé « ${k} » absente`);
ok(`clés web668 employées par le haut de page : ${used.size}, présentes dans les 9 langues`);
const allTexts = JSON.stringify(HOME668_TEXTS) + LANGS.map((l) => ["home.title", "home.subtitle", "home.free", "trust.verified", "trust.payment", "trust.cancel"].map((k) => W668[l][k]).join(" ")).join(" ");
if (/tous vérifiés|tous les profils|all verified|every (sitter|profile)|gagne|earn|revenu|income/i.test(allTexts)) fail("promesse interdite dans les textes");
if (/\d{2,}/.test(JSON.stringify(HOME668_TEXTS))) fail("chiffre inattendu dans home668.ts");
if (!/hours: CANCEL_HOURS/.test(src("components/home668/Hero668.tsx")) || !/const CANCEL_HOURS = 72;/.test(src("components/home668/Hero668.tsx"))) fail("annulation : trust.cancel doit recevoir {hours: 72} (règle du serveur)");
ok("aucune promesse interdite ; annulation = trust.cancel {hours: 72}");

// ── 2. Un seul H1 ──
const count = (s, re) => (s.match(re) || []).length;
const hero = src("components/home668/Hero668.tsx"), page = src("app/(site)/page.tsx"), form = src("components/ParisHeroForm.tsx");
if (count(hero, /<h1\b/g) !== 1) fail(`Hero668.tsx : ${count(hero, /<h1\b/g)} <h1> (1 attendu)`);
if (count(page, /<h1\b/g) || count(form, /<h1\b/g)) fail("un <h1> en trop dans page.tsx ou ParisHeroForm.tsx");
if (!/<Hero668\b/.test(page)) fail("page.tsx ne rend pas Hero668");
ok("un seul <h1> (Hero668), aucun dans page.tsx ni ParisHeroForm.tsx");

// ── 2 bis. 23/12/2026 — vidéo « comment ça marche » (une par langue) et connexion mise en avant ──
// Vidéo : chaque langue déclarée a ses 3 fichiers dans public/videos (vidéo ≤ 5 Mo, image d'aperçu ≤ 250 Ko, sous-titres
// WebVTT), rien n'est chargé avant l'appui (preload="none"), et l'accueil rend le bloc dans « Comment ça marche ».
const video = src("components/home668/HowVideo2312.tsx");
const videoLangs = [...video.matchAll(/^\s{2}([a-z]{2}): \{$/gm)].map((m) => m[1]);
if (!videoLangs.length) fail("HowVideo2312 : aucune langue déclarée");
for (const l of videoLangs) {
  for (const [ext, max] of [["mp4", 5 * 1024 * 1024], ["jpg", 250 * 1024], ["vtt", 20 * 1024]]) {
    const f = join(SITE, "public", "videos", `hopetsit-how-it-works-${l}.${ext}`);
    if (!existsSync(f)) { fail(`vidéo ${l} : fichier absent public/videos/hopetsit-how-it-works-${l}.${ext}`); continue; }
    if (statSync(f).size > max) fail(`vidéo ${l} : ${ext} trop lourd (${Math.round(statSync(f).size / 1024)} Ko)`);
    if (!video.includes(`/videos/hopetsit-how-it-works-${l}.${ext}`)) fail(`vidéo ${l} : ${ext} non déclaré dans HowVideo2312`);
  }
  const vtt = join(SITE, "public", "videos", `hopetsit-how-it-works-${l}.vtt`);
  if (existsSync(vtt) && !readFileSync(vtt, "utf8").startsWith("WEBVTT")) fail(`vidéo ${l} : sous-titres pas au format WebVTT`);
}
if (!/preload="none"/.test(video)) fail('HowVideo2312 : la vidéo doit rester preload="none" (aucun poids avant l\'appui)');
if (!/<HowVideo2312 lang=\{lang\} \/>/.test(page) || page.indexOf("<HowVideo2312") < page.indexOf("data-home-steps-1711")) fail("page.tsx : la vidéo doit être rendue dans la section « Comment ça marche »");
ok(`vidéo « comment ça marche » : ${videoLangs.join(", ")} — 3 fichiers par langue, rien de chargé avant l'appui`);
// Connexion mise en avant (demande de Daniel, 23/12) : contrôlée dès qu'elle est branchée sur l'accueil — bande
// « Déjà inscrit ? » à partir de 640 px, pastille dans le bandeau sur téléphone, même lien que l'accueil d'avant.
const ACCOUNT_ON = /<Account2312\b/.test(page);
if (ACCOUNT_ON) {
  const band = src("components/home668/Account2312.tsx");
  if (!/account=\{\{ href: accountHref/.test(page)) fail("page.tsx : la pastille de connexion du téléphone (Hero668 account=) n'est pas branchée");
  if (!/"\/login\?redirect=%2Fdashboard"/.test(page) || !/"\/dashboard"/.test(page)) fail("page.tsx : lien de connexion attendu /login?redirect=%2Fdashboard (visiteur) ou /dashboard (connecté)");
  if (!/className="hidden [^"]*sm:block/.test(band)) fail("Account2312 : la bande ne doit s'afficher qu'à partir de 640 px");
  if (!/sm:hidden/.test(hero.slice(hero.indexOf("data-home668-account")))) fail("Hero668 : la pastille de connexion ne doit s'afficher que sous 640 px");
  for (const k of ["signup_have", "home_dash_title", "home_dash_sub", "home_dash_cta_login", "home_dash_cta_open"]) {
    const n = (src("lib/i18n/translations.ts").match(new RegExp(`\\b${k}:`, "g")) || []).length;
    if (n < LANGS.length) fail(`connexion : clé « ${k} » présente dans ${n} langues sur ${LANGS.length}`);
  }
  ok("connexion mise en avant : bande (≥ 640 px) + pastille (téléphone), 5 clés présentes dans les 9 langues");
} else {
  console.log("(connexion mise en avant : pas branchée sur l'accueil — contrôles non exécutés)");
}

// ── 3. Mesure : repères d'AVANT ──
const MEASURE_BEFORE = [
  // page.tsx (accueil d'avant)
  "home_etapes_publier", "home_final_gardien", "home_final_publier", "home_gardien",
  // ParisHeroForm.tsx
  "hero_form_depart_passe_663", "hero_form_depart_recale_663", "hero_form_login", "hero_form_sans_dates", "hero_form_service",
  "hero_form_touche", "hero_form_voir", "signup_web_hero", "hero_date_", "hero_form_refus_", "hero_form_carte", "hero_form_carte_off",
  "hero_form_a_confirmer", "hero_form_deja", "hero_form_envoye", "hero_etape2_vue", "hero_etape3_vue", "hero_form_dates",
  "hero_form_email", "hero_form_postal", "hero_form_preciser", "lecture_defile", "lecture_", "hero_form_sans_service",
  "hero_form_sans_lieu", "hero_form_sans_email",
];
// Retiré avec l'ancien héros (scène du chiot aux 3 autocollants) : `home_scene_${r}` — remplacé par les cartes
// « Devenir gardien » (home_gardien, gardé) et « Devenir promeneur » (home_promeneur, nouveau).
const all = page + form + hero;
const lost = MEASURE_BEFORE.filter((l) => !all.includes(`"${l}`) && !all.includes("`" + l));
if (lost.length) fail(`repères de mesure perdus : ${lost.join(", ")}`);
for (const l of ["home_promeneur", "hero_form_lieu_668", "home668_etape2_vue"]) if (!all.includes(`"${l}"`)) fail(`repère 668 absent : ${l}`);
if (!/trackSiteEvent\("cta_click", \{ label \}\)/.test(hero)) fail("cartes gardien / promeneur : trackSiteEvent absent");
ok(`mesure : ${MEASURE_BEFORE.length} repères d'avant toujours présents (+ home_promeneur, hero_form_lieu_668, home668_etape2_vue)`);

// ── 4. Liens et sections (page rendue) ──
const LINKS_BEFORE = ["/become-a-pet-sitter/dallas", "/blog/finding-a-pet-sitter-in-austin", "/blog/how-much-does-a-pet-sitter-cost-in-dallas", "/blog/what-is-cat-sitting", "/blog/what-is-dog-sitting", "/boutique", "/cgu", "/devenir-petsitter", "/devenir-petsitter/paris", "/download", "/faq",
  "/garde-animaux/boulogne-billancourt", "/garde-animaux/issy-les-moulineaux", "/garde-animaux/levallois-perret", "/garde-animaux/montreuil", "/garde-animaux/neuilly-sur-seine", "/garde-animaux/paris",
  ...Array.from({ length: 20 }, (_, i) => `/garde-animaux/paris-${i + 1}`), "/garde-animaux/versailles", "/garde-animaux/vincennes", "/pawmap",
  ...["arlington-tx", "atlanta", "austin", "boston", "chicago", "cincinnati", "columbus", "dallas", "decatur-ga", "denver", "detroit", "fort-worth", "frisco", "honolulu", "houston", "indianapolis", "los-angeles", "miami", "minneapolis", "naples-fl", "new-york", "phoenix", "plano", "san-francisco", "seattle"].map((c) => `/pet-sitting/${c}`),
  "/pricing", "/villes", "https://apps.apple.com/app/hopetsit/id6763645719", "https://play.google.com/store/apps/details?id=com.cardellihermanos.hopetsit"];
// (la carte PawMap, chargée côté navigateur seulement, ajoutait leafletjs.com et openstreetmap.org/copyright : non comptés ici)
// 23/12/2026 (BOB, accord de Daniel : « Oui, raccourcis ») — accueil ramené à 7 sections : la section des services
// (data-home-services-1011), la carte + le tableau de bord (liens /login?redirect=%2Fdashboard et /signup) et les produits
// ont quitté l'accueil ; /boutique reste dans le pied de page.
const SECTIONS_BEFORE = ["data-home-trust-1711", "data-home-steps-1711", "data-home-stores-1011", "data-home-final-1011"];
const base = process.argv[2];
if (base) {
  const before = bad;
  const res = await fetch(`${base.replace(/\/$/, "")}/`);
  const html = await res.text();
  const main = html;
  const h1 = count(main, /<h1\b/g);
  if (h1 !== 1) fail(`page rendue : ${h1} <h1> (1 attendu)`);
  const hrefs = new Set([...main.matchAll(/href="([^"]+)"/g)].map((m) => m[1].replace(/&amp;/g, "&")));
  const gone = LINKS_BEFORE.filter((h) => ![...hrefs].some((x) => x === h || x.startsWith(h + "&") || (h.startsWith("https://play.google.com") && x.startsWith(h))));
  if (gone.length) fail(`liens d'avant absents de la page : ${gone.join(", ")}`);
  const secGone = SECTIONS_BEFORE.filter((s) => !main.includes(s));
  if (secGone.length) fail(`sections d'avant absentes : ${secGone.join(", ")}`);
  for (const s of ["data-home668-hero", "data-home668-join-section", 'data-testid="hero-form"', 'data-testid="hero-services-1011"', 'id="publier"', "/signup?role=walker"]) if (!main.includes(s)) fail(`page rendue : « ${s} » absent`);
  if (ACCOUNT_ON) for (const s of ['data-home-account-2312="visitor"', "data-home668-account", "/login?redirect=%2Fdashboard"]) if (!main.includes(s) && !main.includes(s.replace(/&/g, "&amp;"))) fail(`page rendue : connexion « ${s} » absente`);
  if (bad === before) ok(`page rendue (${base}) : 1 <h1>, ${LINKS_BEFORE.length} liens d'avant présents, ${SECTIONS_BEFORE.length} sections d'avant + haut 668`);
} else {
  console.log("(sans adresse : contrôles de la page rendue non exécutés — node scripts/test-home668.mjs http://localhost:3182)");
}

console.log(bad ? `ECHEC (${bad})` : "OK — accueil 668");
process.exit(bad ? 1 : 0);
