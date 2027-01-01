// 06/12/2026 (LEO, lot « l'animal est essentiel dans l'annonce ») — fiche de l'animal : lecture tolérante du serveur,
// ligne « Rex · Corgi · 3 ans », plusieurs animaux, espèces seules, lieu de rendez-vous masqué (meetingPointHidden655),
// textes des 9 langues.
//   node scripts/test-leo0612b.mjs
// Charge les vrais fichiers : aucune copie de la logique ici.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const here = path.dirname(fileURLToPath(import.meta.url));
const read = (rel) => fs.readFileSync(path.join(here, "..", rel), "utf8");
const run = async (src) => {
  const js = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText;
  return import("data:text/javascript;base64," + Buffer.from(js).toString("base64"));
};
const LANGS = ["fr", "en", "es", "de", "it", "pt", "pl", "ko", "ja"];
let n = 0;
const ok = async (name, fn) => { await fn(); n++; console.log("OK    " + name); };

const i18n = await run(read("src/lib/i18n/pet0612.ts"));
globalThis.__pt = i18n.pt0612;
const lib = await run(`const pt0612 = (l: string, k: string, v?: any) => (globalThis as any).__pt(l, k, v);\n` + read("src/lib/pet0612.ts").replace(/^import .*$/gm, ""));
globalThis.__p587 = (await (await import("./hooks667.mjs")).lib("i18n/publish587.ts")).locationDisplay; // 677 : le vrai fichier, avec la règle du lieu (lib/care677)
const SP = { dog: "Chien", cat: "Chat", nac: "NAC", bird: "Oiseau", reptile: "Reptile", other: "Autre" };
const sl = (s) => SP[s];
const M = "https://res.cloudinary.com/x/";

await ok("espèce : clés de l'app et saisies courantes, inconnu = « autre »", () => {
  for (const [k, v] of [["dog", "dog"], ["Dog", "dog"], ["chien", "dog"], ["cat", "cat"], ["Chat", "cat"], ["rabbit", "nac"], ["NAC", "nac"], ["bird", "bird"], ["tortue", "reptile"], ["", "other"], ["licorne", "other"], [null, "other"]]) assert.equal(lib.speciesOf0612(k), v, String(k));
});

await ok("photos : https seulement, avatar d'abord, sans doublon ; âge et poids absurdes ignorés", () => {
  const p = lib.petView0612({ id: "p1", petName: "Rex", category: "dog", avatar: M + "a.jpg", photos: [{ url: M + "a.jpg" }, { url: M + "b.jpg" }, { url: "javascript:alert(1)" }, { url: "" }, null], age: 0, weight: "0", sex: "male" });
  assert.deepEqual(p.photos, [M + "a.jpg", M + "b.jpg"]);
  assert.equal(p.age, null);
  assert.equal(p.weight, "");
  assert.equal(p.sex, "male");
  const q = lib.petView0612({ petName: "Mia", category: "cat", avatar: { url: M + "m.jpg" }, age: "4 ans", weight: 4.5 });
  assert.deepEqual(q.photos, [M + "m.jpg"]); // avatar objet d'une réservation
  assert.equal(q.age, 4);
  assert.equal(q.weight, "4.5");
  assert.equal(lib.petView0612(null), null);
});

await ok("serveur d'aujourd'hui (sans santé détaillée) : rien d'inventé ; champs futurs lus s'ils arrivent", () => {
  const today = lib.petView0612({ id: "p1", petName: "Rex", category: "dog", sterilized: false, microchipped: false, vaccinationStatus: "" });
  assert.equal(today.treatment, ""); assert.equal(today.allergies, ""); assert.equal(today.food, "");
  assert.deepEqual(today.compat, { children: "", dogs: "", cats: "", nac: "" });
  assert.equal(today.sterilized, false);
  const plus = lib.petView0612({ petName: "Rex", currentTreatments: "Comprimé le matin", particularities: ["Diabétique"], medicationAllergies: "Pénicilline", habits: { tags: ["cuddly"], food: "Pas de poulet", sleep: "indoor" }, compatibilities: { withCats: "supervised" } });
  assert.equal(plus.treatment, "Comprimé le matin · Diabétique");
  assert.equal(plus.allergies, "Pénicilline");
  assert.equal(plus.food, "Pas de poulet");
  assert.deepEqual(plus.habitTags, ["cuddly"]);
  assert.equal(plus.compat.cats, "supervised");
});

await ok("ligne courte : 1 animal complet, sans race, sans nom ; 2, 3 et 4 animaux", () => {
  const one = (o) => lib.petHead0612("fr", sl, lib.petsOf0612({ pets: [o] })).replace(/\u00A0/g, " ").replace(/\u2060/g, "");
  assert.equal(one({ petName: "Rex", category: "dog", breed: "Corgi", age: 3 }), "Rex · Corgi · 3 ans");
  assert.equal(one({ petName: "Rex", category: "dog", age: 1 }), "Rex · Chien · 1 an");
  assert.equal(one({ petName: "Mimi", category: "cat" }), "Mimi · Chat");
  assert.equal(one({ category: "cat", breed: "Siamois" }), "Chat · Siamois");
  const many = (names) => lib.petHead0612("fr", sl, lib.petsOf0612({ pets: names.map((x) => ({ petName: x, category: "dog" })) }));
  assert.equal(many(["Rex", "Mia"]), "Rex et Mia");
  assert.equal(many(["Rex", "Mia", "Lulu"]), "Rex, Mia et Lulu");
  assert.equal(many(["Rex", "Mia", "Lulu", "Kiwi"]), "Rex, Mia et 2 autres");
  assert.equal(lib.petsOf0612({ pets: [{}, {}, {}, {}] }).count, 4);
});

await ok("sans fiche : espèces et nombre (`animalTypes`, `animalCount`), jamais un nom", () => {
  const d = lib.petsOf0612({ animalTypes: ["dog", "cat", "dog"], animalCount: 3 });
  assert.deepEqual(d.species, ["dog", "cat"]);
  assert.equal(d.count, 3);
  assert.equal(lib.petHead0612("fr", sl, d), "3 animaux · Chien · Chat");
  assert.equal(lib.petHead0612("fr", sl, lib.petsOf0612({ animalTypes: ["cat"] })), "Chat");
  assert.equal(lib.petHead0612("fr", sl, lib.petsOf0612({})), "");
});

await ok("prénoms seuls pour « Pour Rex » / « Pour Rex et Mia »", () => {
  const d = lib.petsOf0612({ pets: [{ petName: "Rex", category: "dog", breed: "Corgi", age: 3 }] });
  assert.equal(lib.petNames0612("fr", sl, d.pets), "Rex");
  const d2 = lib.petsOf0612({ pets: [{ petName: "Rex" }, { petName: "Mia" }] });
  assert.equal(lib.petNames0612("fr", sl, d2.pets), "Rex et Mia");
  assert.equal(i18n.pt0612("fr", "m_for_pet", { name: "Rex" }), "Pour Rex");
});

await ok("lieu de rendez-vous masqué (meetingPointHidden655) : la phrase, jamais un champ vide ; rempli = l'adresse", () => {
  const ld = globalThis.__p587;
  const hidden = ld("fr", { serviceLocation: "meeting_point", meetingPoint: "", meetingPointHidden655: true });
  assert.ok(hidden.includes("Lieu de rendez-vous communiqué après la réservation"), hidden);
  const filled = ld("fr", { serviceLocation: "meeting_point", meetingPoint: "Parc Monceau" });
  assert.ok(filled.endsWith("Parc Monceau") && !filled.includes("communiqué"), filled);
  const filledFlag = ld("fr", { serviceLocation: "meeting_point", meetingPoint: "Parc Monceau", meetingPointHidden655: true });
  assert.ok(filledFlag.endsWith("Parc Monceau"), filledFlag); // champ rempli = comportement actuel
  assert.equal(ld("fr", { meetingPointHidden655: true }), "Lieu de rendez-vous communiqué après la réservation");
  for (const l of LANGS) assert.ok(ld(l, { serviceLocation: "meeting_point", meetingPointHidden655: true }).length > 12, l);
});

await ok("9 langues : toutes les clés présentes, aucune variable perdue, 応募者 (jamais 候補者) en japonais", () => {
  const fr = i18n.PET0612.fr;
  for (const l of LANGS) {
    const d = i18n.PET0612[l];
    assert.ok(d, l);
    for (const k of Object.keys(fr)) {
      assert.ok(typeof d[k] === "string" && d[k].trim(), `${l}.${k} manquant`);
      for (const v of (fr[k].match(/\{[a-z]+\}/g) || [])) assert.ok(d[k].includes(v), `${l}.${k} perd ${v}`);
    }
    assert.ok(!JSON.stringify(d).includes("候補者"), `${l} : 候補者`);
  }
  for (const l of LANGS) assert.notEqual(i18n.pt0612(l, "m_age_n", { n: 3 }), i18n.pt0612(l, "m_age_n"), l);
});

await ok("aucun emoji ni rond gris dans la fiche (règle de Daniel)", () => {
  const src = read("src/components/Pet0612.tsx") + read("src/lib/pet0612.ts");
  assert.ok(!/[\u{1F300}-\u{1FAFF}]/u.test(src), "emoji dans la fiche");
  assert.ok(!/bg-(gray|ink\/10|bg-soft)/.test(src), "fond gris dans la fiche");
});

await ok("l'âge ne se coupe jamais (insécable), 9 langues — c'est la race qui passe à la ligne", () => {
  for (const l of LANGS) {
    const h = lib.petHead0612(l, sl, lib.petsOf0612({ pets: [{ name: "Nala", breed: "Berger australien", age: 2 }] }));
    const age = lib.ageText0612(l, 2);
    assert.ok(h.endsWith("·\u00A0" + age), `${l} : « ${h} »`);
    assert.ok(!/ /.test(age), `${l} : espace sécable dans « ${age} »`);
    assert.ok(h.includes("Berger australien"), `${l} : la race garde ses espaces normaux`);
    assert.ok(!/ /.test(lib.ageText0612(l, 1)), `${l} : 1 an`);
    // aucun point de coupure entre deux caractères de l'âge (japonais « 2歳 », coréen « 2살 »)
    const chars = Array.from(age);
    for (let i = 1; i < chars.length; i += 2) assert.equal(chars[i], "\u2060", `${l} : coupure possible dans « ${age} »`);
    assert.equal(age.replace(/[\u2060]/g, "").replace(/\u00A0/g, " "), i18n.pt0612(l, "m_age_n", { n: 2 }), `${l} : texte visible inchangé`);
  }
});

await ok("stérilisé / pucé : l'état à trois valeurs (655) prime, « unknown » n'est jamais « non »", () => {
  const v = (o) => lib.petView0612({ name: "Rex", ...o });
  assert.equal(v({ sterilized: false }).sterilizedState, "", "serveur d'avant : booléen faux = rien d'affiché");
  assert.equal(v({}).microchippedState, "");
  assert.equal(v({ sterilizedState655: "unknown" }).sterilizedState, "unknown");
  assert.equal(v({ sterilized: true }).sterilizedState, "yes");
  assert.equal(v({ sterilized: false, sterilizedState655: "no" }).sterilizedState, "no");
  assert.equal(v({ sterilized: true, sterilizedState655: "unknown" }).sterilized, false);
  assert.equal(v({ microchipped: false, microchippedState655: "yes" }).microchipped, true);
  assert.equal(v({ microchippedState655: "bidon", microchipped: true }).microchippedState, "yes");
  // galerie 655 : ajoutée après l'avatar et les photos, adresses web seulement, sans doublon
  const g = v({ avatar: M + "a.jpg", photos: [{ url: M + "b.jpg" }], gallery655: [{ url: M + "b.jpg" }, { url: M + "c.jpg" }, "javascript:alert(1)", M + "e.jpg"] });
  assert.deepEqual(g.photos, [M + "a.jpg", M + "b.jpg", M + "c.jpg", M + "e.jpg"]);
});

await ok("655e : « Le propriétaire regarde un autre profil… » = mots EXACTS de l'app (lot10_other_line), 9 langues", () => {
  const dart = fs.readFileSync(path.join(here, "..", "..", "frontend/lib/localization/v565/lot10_i18n.dart"), "utf8");
  const vals = [...dart.matchAll(/'lot10_other_line':\s*"([^"]+)"/g)].map((m) => m[1]);
  assert.equal(vals.length, 9, "9 langues dans l'app");
  const site = LANGS.map((l) => i18n.pt0612(l, "m_other_chosen"));
  for (const v of site) assert.ok(vals.includes(v), `phrase du site absente de l'app : « ${v} »`);
  assert.equal(new Set(site).size, 9);
});

await ok("655e : « [MASQUÉ] » → « (coordonnées masquées) » = mots EXACTS de l'app (lot10_masked), plusieurs = un seul", async () => {
  const dart = fs.readFileSync(path.join(here, "..", "..", "frontend/lib/localization/v565/lot10_i18n.dart"), "utf8");
  const vals = [...dart.matchAll(/'lot10_masked':\s*"([^"]+)"/g)].map((m) => m[1]);
  assert.equal(vals.length, 9, "9 langues dans l'app");
  const mk = await run(read("src/lib/masked655.ts"));
  for (const l of LANGS) {
    const lab = mk.MASK_LABELS_655[l];
    assert.ok(vals.includes(lab), `${l} : « ${lab} » absent de l'app`);
    assert.equal(mk.maskText655("Appelle-moi au [MASQUÉ] [MASQUÉ], ou [MASQUÉ]", l), `Appelle-moi au ${lab}, ou ${lab}`, l);
    assert.equal(mk.maskText655("[MASQUÉ], [MASQUÉ] / [MASQUÉ]", l), lab);
  }
  assert.equal(mk.maskText655("Rien à masquer", "fr"), "Rien à masquer");
  // changement de langue sans rechargement : un libellé déjà affiché (ou le marqueur brut) passe dans la nouvelle langue
  assert.equal(mk.relabel655("Appelle-moi au (coordonnées masquées) demain", "ja"), "Appelle-moi au (連絡先は非表示) demain");
  assert.equal(mk.relabel655("Tel (contact details hidden)", "fr"), "Tel (coordonnées masquées)");
  assert.equal(mk.relabel655("[MASQUÉ] [MASQUÉ]", "de"), "(Kontaktdaten verborgen)");
  assert.equal(mk.relabel655("Rien (entre parenthèses) ici", "en"), "Rien (entre parenthèses) ici");
  assert.ok(/startMaskedSync655\(lang\)/.test(read("src/lib/i18n/LanguageProvider.tsx")), "LanguageProvider ne fait pas suivre la langue");
  // toute une réponse : objets et listes, le reste intact (même référence quand rien ne change)
  const clean = { a: [1, "x"], b: { c: "y" } };
  assert.equal(mk.deepMask655(clean, "fr"), clean);
  const r = mk.deepMask655({ post: { body: "Tel [MASQUÉ]", pets: [{ bio: "[MASQUÉ][MASQUÉ]" }] }, n: 3 }, "en");
  assert.deepEqual(r, { post: { body: "Tel (contact details hidden)", pets: [{ bio: "(contact details hidden)" }] }, n: 3 });
  // branché sur TOUTES les réponses du serveur (request), pas écran par écran
  assert.ok(/deepMask655\(data, uiLang655\(\)\)/.test(read("src/lib/api.ts")), "request() ne traduit pas le marqueur");
});

console.log(`\n${n}/13 cas OK`);
