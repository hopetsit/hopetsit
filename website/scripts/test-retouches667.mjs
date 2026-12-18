// 667 (LEO, 17/12/2026 au soir — dernières retouches avant publication).   node scripts/test-retouches667.mjs
//   1. NOMBRE D'ANIMAUX (cas réel de Nina : deux chihuahuas, la demande disait 1) : changé avec les dates, ou seul ;
//   2. VÉRIFICATION D'IDENTITÉ : aucun montant écrit en dur, dans aucune langue ;
//   4. COMPTE AMÉRICAIN : livres et pouces affichés ET tapés, kg et cm envoyés ; anglais sans « 24 h », « » ni € ;
//   3. bouton secondaire : cerclé (NORME_DESIGN), jamais la même apparence qu'un bouton éteint.
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { comp, lib, LANGS, SITE } from "./hooks667.mjs";
let n = 0; const eq = (a, b, m) => { assert.deepEqual(a, b, m); n += 1; }; const ok = (c, m) => { assert.ok(c, m); n += 1; };

// ── 1. nombre d'animaux ──
const P = await lib("pet0612.ts"), { updatePostDates620 } = await lib("api.ts"), { u667 } = await lib("i18n/us667.ts"), { datesPayload667 } = await lib("datesPreview667.ts"), { readDatesResult667 } = await lib("payState667.ts");
const luna = { id: "p1", petName: "Luna", category: "dog", breed: "Chihuahua", age: 3 }, sp = () => "Chien";
eq(P.petsOf0612({ pets: [luna], animalCount: 2 }).count, 2, "une fiche, deux animaux annoncés : deux"); eq(P.petsOf0612({ pets: [luna], animalCount: 1 }).count, 1); eq(P.petsOf0612({ pets: [luna] }).count, 1, "ancienne demande"); eq(P.petsOf0612({ pets: [luna, { ...luna, id: "p2" }], animalCount: 1 }).count, 2, "jamais moins que les fiches"); eq(P.petsOf0612({ animalTypes: ["dog"], animalCount: 0 }).count, 1); eq(P.petsOf0612({ animalTypes: ["dog"], animalCount: 3 }).count, 3);
eq(P.petHeadParts0612("fr", sp, P.petsOf0612({ pets: [luna], animalCount: 2 })).slice(0, 3), ["2 animaux", "Luna", "Chihuahua"], "les gardiens lisent « 2 animaux »"); eq(P.petHeadParts0612("fr", sp, P.petsOf0612({ pets: [luna], animalCount: 1 }))[0], "Luna", "un seul : rien de plus");
const sent = []; globalThis.fetch = async (u, o) => { sent.push({ u: String(u), m: o.method, b: JSON.parse(o.body) }); return new Response(JSON.stringify({ post: { id: "d1", animalCount: 2 } }), { status: 200, headers: { "Content-Type": "application/json" } }); };
const post = { id: "d1", serviceTypes: ["house_sitting"], dateMode: "exact", startDate: "2027-03-10T00:00:00.000Z", endDate: "2027-03-24T00:00:00.000Z", startDay: "2027-03-10", endDay: "2027-03-24", dayOnly: true, pets: [luna], animalCount: 1 };
await updatePostDates620("d1", null, undefined, 2); const only = sent.pop(); eq([only.m, only.u.endsWith("/posts/d1"), only.b], ["PATCH", true, { animalCount: 2 }], "animaux seuls : les dates ne partent pas");
await updatePostDates620("d1", datesPayload667(post, { mode: "exact", start: "2027-03-10", end: "2027-03-22", time: "" }), undefined, 2);
eq(sent.pop().b, { dateMode: "exact", startDate: "2027-03-10T00:00:00.000Z", endDate: "2027-03-22T00:00:00.000Z", dayOnly: true, startDay: "2027-03-10", endDay: "2027-03-22", animalCount: 2 }, "dates et animaux ensemble");
await updatePostDates620("d1", datesPayload667(post, { mode: "exact", start: "2027-03-10", end: "2027-03-22", time: "" })); ok(!("animalCount" in sent.pop().b), "dates seules : le nombre ne part pas");

const req = createRequire(join(SITE, "package.json")), React = req("react"), { renderToStaticMarkup } = req("react-dom/server");
const E = await comp("PostDatesEditor620.tsx"), { SignatureButton } = await comp("SignatureButton.tsx"), { LanguageProvider } = await lib("i18n/LanguageProvider.tsx");
const html = (l, c, p) => renderToStaticMarkup(React.createElement(LanguageProvider, { base: l, baseDict: JSON.parse(readFileSync(join(SITE, `src/lib/i18n/generated/${l}.json`), "utf8")), locked: true }, React.createElement(c, p))).replace(/&#x27;/g, "'");
const editor = (l, p) => html(l, E.PostDatesEditor620, { post: p, lang: l, onSaved() {}, startLabel: "a", endLabel: "b", applications: [] });
for (const l of LANGS) {
  const h = editor(l, post); ok(h.includes('data-animaux-667="1"') && h.includes(u667(l, "pets_count")) && h.includes(u667(l, "pets_less")) && h.includes(u667(l, "pets_more")), `${l} : compteur dans l'éditeur`);
  ok(/aria-label="[^"]*"[^>]*disabled=""[^>]*>−/.test(h), `${l} : pas moins d'un animal`); ok(editor(l, { ...post, animalCount: 2 }).includes('data-animaux-667="2"'), l);
  const note = E.datesNotes667(l, { ...readDatesResult667({}), pets: 2, petsOnly: true }, () => "", "EUR"); eq(note.length, 1); ok(note[0].includes("2") && !/\{\w+\}/.test(note[0]), `${l} : ${note[0]}`);
}
ok(!/\b(vous|votre|vos)\b/i.test(u667("fr", "pets_saved")), "tutoiement");

// ── 2. vérification d'identité : aucun montant en dur ──
const walk = (d) => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : /\.(tsx?|json)$/.test(f) ? [p] : []; });
const KYC = /identi|identyt|Identität|tożsamo|신원|本人確認|KYC/i, MONEY = /(?:[€£$¥₩]\s?\d)|(?:\d[\s  ]?(?:€|EUR\b|euros?\b|유로|ユーロ|zł))/;
for (const f of walk(join(SITE, "src"))) readFileSync(f, "utf8").split("\n").forEach((l, i) => {
  if (/^\s*(\/\/|\*)/.test(l) || !KYC.test(l)) return;
  for (const part of l.split(/[.!?。]\s|",/)) if (KYC.test(part)) { ok(!MONEY.test(part), `${f}:${i + 1} montant à côté de la vérification d'identité : ${part.trim().slice(0, 160)}`); }
});

// ── 3. bouton secondaire ≠ bouton éteint ──
const css = readFileSync(join(SITE, "src/styles/design667.css"), "utf8");
ok(/\.k667-btn--soft \{[^}]*background: #fff;[^}]*inset 0 0 0 1\.5px var\(--k-action\)/.test(css), "« Itinéraire » : blanc cerclé");
const sec = (p) => html("fr", SignatureButton, { tone: "owner", kind: "secondary", label: "Réessayer", ...p }), style = (h) => /style="([^"]+)"/.exec(h)[1];
ok(/#FFFFFF/i.test(style(sec({}))) && /inset/.test(style(sec({}))) && !/inset/.test(style(sec({ disabled: true }))), "SignatureButton secondaire : cerclé, éteint sans contour");
ok(!/· \{pendingCount\}/.test(readFileSync(join(SITE, "src/components/OwnerCandidatesPay3110.tsx"), "utf8")), "« 3 candidats · 2 » retiré");
// ── 4. compte américain ──
const F = await lib("fmt667.ts"), us = (f, ...a) => f(...a, "en", true);
eq([us(F.petSize667, "12", "weight"), us(F.petSize667, "50", "height"), us(F.petSize667, "12 kg", "weight"), us(F.petSize667, "12,5", "weight"), us(F.petSize667, "tiny", "weight")], ["26 lb", "20 in", "26 lb", "28 lb", "tiny"], "affichage, comme l'app");
eq([F.petSize667("12", "weight", "fr"), F.petSize667("50 cm", "height", "en", false)], ["12 kg", "50 cm"], "ailleurs : rien ne change");
eq([us(F.petStore667, "26", "", "weight"), us(F.petStore667, "20", "", "height"), us(F.petStore667, "26 lbs", "", "weight"), us(F.petStore667, "12 kg", "", "weight"), us(F.petStore667, "", "12", "weight")], ["11.79", "50.8", "11.79", "12", ""], "tapé en lb et in, envoyé en kg et cm");
for (const v of ["12", "12.5", "12,5", "3", "0.8", "45", "12 kg"]) eq(us(F.petStore667, us(F.petField667, v, "weight"), v, "weight"), v, `non modifié : « ${v} » repart tel quel`);
eq([us(F.petLabel667, "Weight (kg)", "weight"), us(F.petLabel667, "Height (cm)", "height"), us(F.petLabel667, "e.g. 12", "weight"), us(F.petLabel667, "e.g. 45", "height"), F.petLabel667("Poids (kg)", "weight", "fr")], ["Weight (lb)", "Height (in)", "e.g. 26", "e.g. 18", "Poids (kg)"]);
const flat = (o) => (typeof o === "string" ? [o] : o && typeof o === "object" ? Object.values(o).flatMap(flat) : []);
const english = flat(JSON.parse(readFileSync(join(SITE, "src/lib/i18n/generated/en.json"), "utf8")));
for (const f of readdirSync(join(SITE, "src/lib/i18n")).filter((x) => x.endsWith(".ts") && !["translations.ts", "LanguageProvider.ts", "serverDicts.ts"].includes(x))) for (const v of Object.values(await lib(`i18n/${f}`))) if (v && typeof v === "object" && v.en) english.push(...flat(v.en));
for (const t of english) ok(!/[«»€]|\b\d+ ?h\b/.test(t), `anglais : « 24 h », guillemets français ou euro : ${t.slice(0, 120)}`);
console.log(`test-retouches667 : ${n} contrôles, 0 échec (9 langues).`);
