// 23/12/2026 (BOB) — vidéos « comment ça marche » du GARDIEN et du PROMENEUR, sur les pages de recrutement
// /devenir-petsitter (français) et /become-a-pet-sitter (anglais). Accords de Daniel du 23/12 : gardien et promeneur
// « sur leurs pages », « je valide toutes les vidéos qui arrivent », « tout parfait avec la zik ».
//   node scripts/test-rolevideos2312.mjs      Sortie 0 = vert. Aucun appel à la production.
//   1. Les 4 vidéos déclarées ont leurs 3 fichiers dans public/videos (vidéo ≤ 5 Mo, aperçu ≤ 250 Ko, sous-titres WebVTT).
//   2. Chaque vidéo a son nom de mesure (lecture_video_<clé>), sans doublon, et un libellé pour les lecteurs d'écran.
//   3. Le lecteur est celui de l'accueil : rien n'est chargé avant l'appui, et sans réglage il reste celui de l'accueil.
//   4. Les deux pages rendent le bloc entre le titre « Comment ça marche » et la liste des étapes.
import { readFileSync, existsSync, statSync } from "node:fs";
import { join } from "node:path";
import { SITE } from "./hooks667.mjs";

let bad = 0;
const fail = (m) => { bad++; console.error("ECHEC —", m); };
const ok = (m) => console.log("ok —", m);
const src = (p) => readFileSync(join(SITE, "src", p), "utf8");

const bloc = src("components/videos2312/RoleVideos2312.tsx");
const lecteur = src("components/home668/HowVideo2312.tsx");

// ── 1. Fichiers ──
const noms = [...bloc.matchAll(/mp4: "\/videos\/(hopetsit-how-it-works-(?:sitter|walker)-(?:fr|en))\.mp4"/g)].map((m) => m[1]);
const attendus = ["sitter-fr", "walker-fr", "sitter-en", "walker-en"].map((x) => `hopetsit-how-it-works-${x}`);
for (const n of attendus) if (!noms.includes(n)) fail(`vidéo non déclarée dans RoleVideos2312 : ${n}`);
for (const n of noms) {
  for (const [ext, max] of [["mp4", 5 * 1024 * 1024], ["jpg", 250 * 1024], ["vtt", 20 * 1024]]) {
    const f = join(SITE, "public", "videos", `${n}.${ext}`);
    if (!existsSync(f)) { fail(`${n} : fichier absent public/videos/${n}.${ext}`); continue; }
    if (statSync(f).size > max) fail(`${n} : ${ext} trop lourd (${Math.round(statSync(f).size / 1024)} Ko)`);
    if (!bloc.includes(`/videos/${n}.${ext}`)) fail(`${n} : ${ext} non déclaré dans RoleVideos2312`);
  }
  const vtt = join(SITE, "public", "videos", `${n}.vtt`);
  if (existsSync(vtt) && !readFileSync(vtt, "utf8").startsWith("WEBVTT")) fail(`${n} : sous-titres pas au format WebVTT`);
}
if (bad === 0) ok(`4 vidéos (gardien et promeneur, français et anglais) : 3 fichiers chacune, tailles dans les limites`);

// ── 2. Mesure et libellés ──
const cles = [...bloc.matchAll(/cle: "([a-z_]+)"/g)].map((m) => m[1]);
for (const c of ["gardien_fr", "promeneur_fr", "gardien_en", "promeneur_en"]) if (cles.filter((x) => x === c).length !== 1) fail(`nom de mesure « ${c} » attendu une fois (trouvé ${cles.filter((x) => x === c).length})`);
if ((bloc.match(/label: "[^"]{20,}"/g) || []).length !== 4) fail("chaque vidéo doit avoir son libellé (label) pour les lecteurs d'écran");
if ((bloc.match(/sous: "[^"]{10,}"/g) || []).length !== 4) fail("chaque vidéo doit avoir sa légende (sous)");
if (!/label: `lecture_video_\$\{cle\}`/.test(lecteur)) fail("HowVideo2312 : la mesure doit rester cta_click « lecture_video_<clé> »");

// ── 3. Lecteur partagé ──
if (!/export function Player2312\(/.test(lecteur)) fail("HowVideo2312 : Player2312 doit être exporté (lecteur partagé)");
if (!/preload="none"/.test(lecteur)) fail('HowVideo2312 : la vidéo doit rester preload="none" (aucun poids avant l\'appui)');
if (!/loading="lazy"/.test(lecteur)) fail("HowVideo2312 : l'image d'aperçu doit rester loading=\"lazy\"");
if (!/ton = "owner", className = "mx-auto mt-7 max-w-3xl md:mt-10", petit = false/.test(lecteur)) fail("HowVideo2312 : sans réglage, le lecteur doit rester celui de l'accueil (orange, centré, 3xl)");
if (!/<Player2312 v=\{p\[r\]\} ton=\{r\} className="" petit \/>/.test(bloc)) fail("RoleVideos2312 : chaque vidéo doit passer par le lecteur partagé, à la couleur de son rôle");
if (!/sm:grid-cols-2/.test(bloc)) fail("RoleVideos2312 : côte à côte à partir de 640 px, l'une sous l'autre sur téléphone");
if (bad === 0) ok("lecteur partagé avec l'accueil : rien de chargé avant l'appui, couleur du rôle, mesure lecture_video_<clé>");

// ── 4. Pages ──
for (const [chemin, lang, titre] of [["app/(fr)/devenir-petsitter/page.tsx", "fr", "Comment ça marche sur HoPetSit"], ["app/(en)/become-a-pet-sitter/page.tsx", "en", "How to start on HoPetSit"]]) {
  const page = src(chemin);
  const iTitre = page.indexOf(titre), iBloc = page.indexOf(`<RoleVideos2312 lang="${lang}" />`), iEtapes = page.indexOf("{STEPS.map(");
  if (!page.includes('import { RoleVideos2312 } from "@/components/videos2312/RoleVideos2312";')) fail(`${chemin} : import du bloc absent`);
  if (iBloc < 0) fail(`${chemin} : <RoleVideos2312 lang="${lang}" /> absent`);
  else if (!(iTitre >= 0 && iTitre < iBloc && iBloc < iEtapes)) fail(`${chemin} : les vidéos doivent être entre le titre « ${titre} » et la liste des étapes`);
  if ((page.match(/<h1/g) || []).length !== 1) fail(`${chemin} : un seul <h1> attendu`);
}
if (bad === 0) ok("pages /devenir-petsitter et /become-a-pet-sitter : vidéos sous le titre « comment ça marche », avant les étapes");

// ── 5. Page « Comment ça marche » (/how-it-works) : les trois vidéos côte à côte, sous l'en-tête et avant les 4 étapes ──
//    (contrôlé dès que le bloc est branché sur la page)
const hiw = src("app/(site)/how-it-works/page.tsx");
if (/<AllVideos2312\b/.test(hiw)) {
  const iHero = hiw.indexOf("</PageHero>"), iBloc = hiw.indexOf("<AllVideos2312 lang={lang} />"), iEtapes = hiw.indexOf("{steps.map(");
  if (!(iHero >= 0 && iHero < iBloc && iBloc < iEtapes)) fail("how-it-works : les vidéos doivent être sous l'en-tête et avant les 4 étapes");
  if (!/const \{ t, lang \} = useT\(\);/.test(hiw)) fail("how-it-works : la langue du visiteur doit être lue (useT) pour choisir les vidéos");
  if (!/md:grid-cols-3/.test(bloc)) fail("AllVideos2312 : trois colonnes à partir de 768 px, une seule sur téléphone");
  if (!/lang !== "fr" && lang !== "en"/.test(bloc)) fail("AllVideos2312 : hors français et anglais, seule la vidéo du propriétaire est montrée");
  if (!/key=\{`\$\{i\.ton\}-\$\{lang\}`\}/.test(bloc)) fail("AllVideos2312 : les lecteurs doivent être recréés quand la langue change (key)");
  if (bad === 0) ok("page /how-it-works : 3 vidéos côte à côte (propriétaire, gardien, promeneur), propriétaire seul dans les autres langues");
} else {
  console.log("(page /how-it-works : bloc des 3 vidéos pas branché — contrôles non exécutés)");
}

console.log(bad ? `ECHEC (${bad})` : "OK — vidéos des rôles 2312");
process.exit(bad ? 1 : 0);
