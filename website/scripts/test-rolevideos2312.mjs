// 23/12/2026 (BOB) — vidéos « comment ça marche » du GARDIEN et du PROMENEUR.
// Accords de Daniel du 23/12 : gardien et promeneur « sur leurs pages », « je valide toutes les vidéos qui arrivent »,
// « tout parfait avec la zik », puis « fais toutes les vidéos et toutes les langues ».
//   node scripts/test-rolevideos2312.mjs      Sortie 0 = vert. Aucun appel à la production.
//   1. Chaque langue déclarée a ses DEUX vidéos (gardien, promeneur), chacune avec ses 3 fichiers dans public/videos
//      (vidéo ≤ 5 Mo, aperçu ≤ 250 Ko, sous-titres WebVTT) ; le français et l'anglais sont toujours là.
//   2. Chaque vidéo a son nom de mesure (lecture_video_<clé>), sans doublon, un libellé et une légende.
//   3. Le lecteur est celui de l'accueil : rien n'est chargé avant l'appui, et sans réglage il reste celui de l'accueil.
//   4. Les pages de recrutement qui existent (fr, en, es, de, it) rendent le bloc entre le titre « comment ça marche » et la
//      liste des étapes, dès que la langue a ses vidéos.
//   5. Page /how-it-works : les trois vidéos côte à côte ; une langue sans vidéos de rôle garde celle du propriétaire.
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
const noms = [...bloc.matchAll(/mp4: "\/videos\/(hopetsit-how-it-works-(?:sitter|walker)-[a-z]{2})\.mp4"/g)].map((m) => m[1]);
const langues = [...new Set(noms.map((n) => n.slice(-2)))];
for (const l of ["fr", "en"]) if (!langues.includes(l)) fail(`langue attendue absente de RoleVideos2312 : ${l}`);
for (const l of langues) for (const r of ["sitter", "walker"]) if (!noms.includes(`hopetsit-how-it-works-${r}-${l}`)) fail(`vidéo non déclarée dans RoleVideos2312 : ${r} ${l}`);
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
if (bad === 0) ok(`${noms.length} vidéos (gardien et promeneur) dans ${langues.length} langues : ${langues.join(", ")} — 3 fichiers chacune, tailles dans les limites`);

// ── 2. Mesure et libellés ──
const cles = [...bloc.matchAll(/cle: "([a-z_]+)"/g)].map((m) => m[1]);
for (const l of langues) for (const c of [`gardien_${l}`, `promeneur_${l}`]) if (cles.filter((x) => x === c).length !== 1) fail(`nom de mesure « ${c} » attendu une fois (trouvé ${cles.filter((x) => x === c).length})`);
if ((bloc.match(/label: "[^"]{12,}"/g) || []).length !== noms.length) fail("chaque vidéo doit avoir son libellé (label) pour les lecteurs d'écran");
if ((bloc.match(/sous: "[^"]{8,}"/g) || []).length !== noms.length) fail("chaque vidéo doit avoir sa légende (sous)");
for (const l of langues) if (!new RegExp(`^  ${l}: "[^"]{8,}",$`, "m").test(bloc.slice(bloc.indexOf("OWNER_SOUS_2312")))) fail(`légende du propriétaire absente pour ${l}`);
// Tablette (768 px, trois colonnes de 232 px) — constaté le 23/12 : « ペットシッター：登録から報酬まで » passait à la ligne
// pour UN caractère, « 산책 도우미: … 6단계. » aussi. Les légendes coréennes et japonaises tiennent sur une ligne (15 px par
// caractère plein : 14 au plus en japonais, 20 signes au plus en coréen) et toutes les légendes se coupent en lignes équilibrées.
for (const [l, max] of [["ja", 14], ["ko", 20]]) {
  const iL = bloc.indexOf(`\n  ${l}: {\n`);
  if (iL < 0) continue;
  const fin = bloc.indexOf("\n  },\n", iL);
  const leg = [...bloc.slice(iL, fin).matchAll(/sous: "([^"]+)"/g)].map((m) => m[1]);
  const prop = (bloc.slice(bloc.indexOf("OWNER_SOUS_2312")).match(new RegExp(`^  ${l}: "([^"]+)",$`, "m")) || [])[1];
  for (const x of [...leg, prop].filter(Boolean)) if ([...x].length > max) fail(`légende ${l} trop longue pour une tablette (${[...x].length} > ${max}) : ${x}`);
}
if ((bloc.match(/<figcaption className=\{`mt-2\.5 text-balance /g) || []).length !== 2) fail("les légendes des vidéos doivent se couper en lignes équilibrées (text-balance) : pas de mot seul sur la 2e ligne à 768 px");
if (!/label: `lecture_video_\$\{cle\}`/.test(lecteur)) fail("HowVideo2312 : la mesure doit rester cta_click « lecture_video_<clé> »");

// ── 3. Lecteur partagé ──
if (!/export function Player2312\(/.test(lecteur)) fail("HowVideo2312 : Player2312 doit être exporté (lecteur partagé)");
if (!/preload="none"/.test(lecteur)) fail('HowVideo2312 : la vidéo doit rester preload="none" (aucun poids avant l\'appui)');
if (!/loading="lazy"/.test(lecteur)) fail("HowVideo2312 : l'image d'aperçu doit rester loading=\"lazy\"");
if (!/ton = "owner", className = "mx-auto mt-7 max-w-3xl md:mt-10", petit = false/.test(lecteur)) fail("HowVideo2312 : sans réglage, le lecteur doit rester celui de l'accueil (orange, centré, 3xl)");
if ((bloc.match(/<Player2312 v=\{p\[r\]\} ton=\{r\} className="" petit \/>/g) || []).length !== 1) fail("RoleVideos2312 : chaque vidéo doit passer par le lecteur partagé, à la couleur de son rôle");
if (!/sm:grid-cols-2/.test(bloc)) fail("RoleVideos2312 : côte à côte à partir de 640 px, l'une sous l'autre sur téléphone");
if (bad === 0) ok("lecteur partagé avec l'accueil : rien de chargé avant l'appui, couleur du rôle, mesure lecture_video_<clé>");

// ── 4. Pages de recrutement ──
const PAGES = [["app/(fr)/devenir-petsitter/page.tsx", "fr", "Comment ça marche sur HoPetSit"], ["app/(en)/become-a-pet-sitter/page.tsx", "en", "How to start on HoPetSit"],
  ["app/(es)/ser-cuidador-de-mascotas/page.tsx", "es", "Cómo funciona"], ["app/(de)/tiersitter-werden/page.tsx", "de", "So funktioniert es"], ["app/(it)/diventare-pet-sitter/page.tsx", "it", "Come funziona"]];
const branchees = [];
for (const [chemin, lang, titre] of PAGES) {
  const page = src(chemin);
  if (!langues.includes(lang)) { if (/<RoleVideos2312\b/.test(page)) fail(`${chemin} : le bloc est branché alors que la langue ${lang} n'a pas ses vidéos`); continue; }
  const iTitre = page.indexOf(titre), iBloc = page.indexOf(`<RoleVideos2312 lang="${lang}" />`), iEtapes = page.indexOf("{STEPS.map(");
  if (!page.includes('import { RoleVideos2312 } from "@/components/videos2312/RoleVideos2312";')) fail(`${chemin} : import du bloc absent`);
  if (iBloc < 0) fail(`${chemin} : <RoleVideos2312 lang="${lang}" /> absent`);
  else if (!(iTitre >= 0 && iTitre < iBloc && iBloc < iEtapes)) fail(`${chemin} : les vidéos doivent être entre le titre « ${titre} » et la liste des étapes`);
  if ((page.match(/<h1/g) || []).length !== 1) fail(`${chemin} : un seul <h1> attendu`);
  branchees.push(lang);
}
if (bad === 0) ok(`pages de recrutement (${branchees.join(", ")}) : vidéos sous le titre « comment ça marche », avant les étapes`);

// ── 5. Page « Comment ça marche » (/how-it-works) : les trois vidéos côte à côte, sous l'en-tête et avant les 4 étapes ──
const hiw = src("app/(site)/how-it-works/page.tsx");
{
  const iHero = hiw.indexOf("</PageHero>"), iBloc = hiw.indexOf("<AllVideos2312 lang={lang} />"), iEtapes = hiw.indexOf("{steps.map(");
  if (!(iHero >= 0 && iHero < iBloc && iBloc < iEtapes)) fail("how-it-works : les vidéos doivent être sous l'en-tête et avant les 4 étapes");
  if (!/const \{ t, lang \} = useT\(\);/.test(hiw)) fail("how-it-works : la langue du visiteur doit être lue (useT) pour choisir les vidéos");
  if (!/md:grid-cols-3/.test(bloc)) fail("AllVideos2312 : trois colonnes à partir de 768 px, une seule sur téléphone");
  if (!/if \(!p\) return <Player2312 key=\{owner\.lang\} v=\{owner\}/.test(bloc)) fail("AllVideos2312 : une langue sans vidéos de rôle doit garder la vidéo du propriétaire seule");
  if (!/key=\{`\$\{i\.ton\}-\$\{lang\}`\}/.test(bloc)) fail("AllVideos2312 : les lecteurs doivent être recréés quand la langue change (key)");
  if (bad === 0) ok("page /how-it-works : 3 vidéos côte à côte (propriétaire, gardien, promeneur) ; propriétaire seul si la langue n'a pas les deux autres");
}

console.log(bad ? `ECHEC (${bad})` : "OK — vidéos des rôles 2312");
process.exit(bad ? 1 : 0);
