// 663 (LEO, 12/12/2026) — le texte du créneau et les dates envoyées par le site :
//   node scripts/test-slot663.mjs
// Charge les VRAIS fichiers du site (src/lib/slot663.ts, src/lib/i18n/app663.ts) ; les chaînes attendues sont celles
// des tests de l'app (frontend/test/form663_test.dart), mot pour mot. Le test se relance lui-même dans plusieurs
// fuseaux (Pego/Paris, Dallas, Séoul, UTC) : l'heure affichée et le jour envoyé sont ceux du lieu de la personne.
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createRequire } from "node:module";

const here = dirname(fileURLToPath(import.meta.url));
const ZONES = ["Europe/Madrid", "America/Chicago", "Asia/Seoul", "UTC"];

if (!process.argv.includes("--child")) {
  // 0. Les textes du site sont ceux de l'app (fichier généré à jour).
  const sync = spawnSync(process.execPath, [join(here, "sync-app663.mjs"), "--check"], { encoding: "utf8" });
  assert.equal(sync.status, 0, `textes de l'app : ${sync.stderr || sync.stdout}`);
  let total = 0;
  for (const tz of ZONES) {
    const r = spawnSync(process.execPath, [fileURLToPath(import.meta.url), "--child"], { encoding: "utf8", env: { ...process.env, TZ: tz } });
    if (r.status !== 0) { console.error(`ÉCHEC dans le fuseau ${tz}\n${r.stdout}\n${r.stderr}`); process.exit(1); }
    const m = /(\d+) contrôles/.exec(r.stdout);
    total += m ? Number(m[1]) : 0;
    console.log(`OK    ${tz} : ${m ? m[1] : "?"} contrôles`);
  }
  console.log(`test-slot663 : ${total} contrôles, 0 échec (${ZONES.length} fuseaux).`);
  process.exit(0);
}

// Imports sans extension (« ./i18n/app663 ») et alias « @/ » → fichiers .ts du site.
registerHooks({
  resolve(spec, ctx, next) {
    if (spec.startsWith("@/")) spec = pathToFileURL(join(here, "..", "src", spec.slice(2))).href;
    if ((spec.startsWith(".") || spec.startsWith("file:")) && !/\.[a-z]+$/i.test(spec)) {
      const base = spec.startsWith("file:") ? fileURLToPath(spec) : join(dirname(fileURLToPath(ctx.parentURL)), spec);
      for (const ext of [".ts", ".tsx"]) if (existsSync(base + ext)) return next(pathToFileURL(base + ext).href, ctx);
    }
    return next(spec, ctx);
  },
});
const S = await import(join(here, "..", "src", "lib", "slot663.ts"));
const { APP_663 } = await import(join(here, "..", "src", "lib", "i18n", "app663.ts"));
const T = await import(join(here, "..", "src", "lib", "timeSlot.ts"));
const TZ = process.env.TZ;
const LANGS = ["fr", "en", "es", "de", "it", "pt", "ko", "ja", "pl"];
let n = 0;
// 663 (D12) — en français l'heure porte des espaces INSÉCABLES (« 17 h 54 » ne se coupe jamais). Les chaînes
// attendues ci-dessous sont celles de l'app, écrites avec des espaces simples : on compare le texte VISIBLE (insécable
// → espace), sauf quand l'attendu contient lui-même une insécable (contrôle strict, § 2 bis et slotNoBreak663).
const NB = "\u00a0";
const vis = (v) => (typeof v === "string" ? v.split(NB).join(" ") : Array.isArray(v) ? v.map(vis) : v);
const hasNb = (v) => (typeof v === "string" ? v.includes(NB) : Array.isArray(v) ? v.some(hasNb) : false);
const eq = (a, b, m) => { assert.deepEqual(hasNb(b) ? a : vis(a), b, `[${TZ}] ${m}`); n++; };
const ok = (c, m) => { assert.ok(c, `[${TZ}] ${m}`); n++; };
const D = (y, mo, d, h = 0, mi = 0, s = 0) => new Date(y, mo - 1, d, h, mi, s);
const same = (a, b, m) => eq(a.getTime(), b.getTime(), m);

// ── 1. Les chaînes des tests de l'app (form663_test.dart), heure « au mur » ──
const now = D(2026, 12, 12, 14, 53, 3); // samedi, l'essai de Daniel
{
  const s = S.in30Start663(now);
  same(s, D(2026, 12, 12, 15, 25), "« Dans 30 min » à 14 h 53 min 03 → 15 h 25");
  eq(S.slotText663({ start: s, durationMinutes: 60, now, lang: "fr" }), "Aujourd'hui, samedi 12 décembre · 15 h 25–16 h 25 · 1 h", "aujourd'hui + 30 min + 1 h");
  eq(S.leadText663(s, now, "fr"), "Départ dans 32 min", "délai avant le départ");
  eq(S.slotText663({ start: D(2026, 12, 13, 10, 30), durationMinutes: 60, now, lang: "fr" }), "Demain, dimanche 13 décembre · 10 h 30–11 h 30 · 1 h", "l'exemple du cahier de Daniel");
  eq(S.slotText663({ start: D(2026, 12, 13, 10, 30), durationMinutes: 30, now, lang: "fr" }), "Demain, dimanche 13 décembre · 10 h 30–11 h · 30 min", "demain, 30 min");
  eq(S.slotText663({ start: D(2026, 12, 15, 9, 0), durationMinutes: 90, now, lang: "fr" }), "Mardi 15 décembre · 9 h–10 h 30 · 1 h 30", "date du calendrier, 1 h 30");
  const late = D(2026, 12, 12, 23, 50);
  const asap = S.asapStart663(late);
  same(asap, D(2026, 12, 13, 0, 5), "« Dès que possible » à 23 h 50 → 0 h 05 le lendemain");
  eq(S.slotText663({ start: asap, durationMinutes: 60, now: late, lang: "fr" }), "Demain, dimanche 13 décembre · 0 h 05–1 h 05 · 1 h", "départ qui franchit minuit : le bon jour");
  eq(S.slotText663({ start: D(2026, 12, 12, 23, 30), durationMinutes: 60, now: late, lang: "fr" }), "Aujourd'hui, samedi 12 décembre · 23 h 30–0 h 30 (dim. 13 déc.) · 1 h", "créneau qui passe minuit : le jour de fin");
  eq(S.slotText663({ start: D(2026, 12, 13, 10, 30), durationMinutes: 60, now, lang: "en" }), "Tomorrow, Sunday, December 13 · 10:30 AM–11:30 AM · 1 h", "anglais, demain");
  eq(S.slotText663({ start: D(2026, 12, 15, 9, 0), durationMinutes: 90, now, lang: "en" }), "Tuesday, December 15 · 9:00 AM–10:30 AM · 1 h 30 min", "anglais, date du calendrier");
  same(S.asapStart663(now), D(2026, 12, 12, 15, 10), "« Dès que possible » = maintenant + 15 min, arrondi aux 5 min");
  same(S.roundUp5_663(D(2026, 12, 12, 15, 25)), D(2026, 12, 12, 15, 25), "15 h 25 pile reste 15 h 25");
  same(S.roundUp5_663(D(2026, 12, 12, 15, 25, 1)), D(2026, 12, 12, 15, 30), "15 h 25 min 01 → 15 h 30");
  same(S.roundUp5_663(D(2026, 12, 12, 15, 23)), D(2026, 12, 12, 15, 25), "15 h 23 → 15 h 25");
  eq(S.slotText663({ start: D(2026, 12, 15), dayOnly: true, now, lang: "fr" }), "Mardi 15 décembre · dans la journée", "jour seul");
  eq(S.slotText663({ start: D(2026, 12, 13, 10, 30), now, lang: "fr" }), "Demain, dimanche 13 décembre · 10 h 30", "sans durée ni fin : l'heure de départ seule");
  eq(S.slotText663({ start: D(2026, 12, 14, 9, 0), end: D(2026, 12, 18, 20, 0), now, lang: "fr" }), "Lundi 14 décembre · 9 h–20 h (ven. 18 déc.)", "garde de plusieurs jours : pas de durée");
  eq(S.leadText663(D(2026, 12, 12, 14, 0), now, "fr"), "", "départ passé : pas de délai");
  eq(S.leadText663(D(2026, 12, 13, 10, 30), now, "fr"), "", "départ à plus de 12 h : pas de délai");
  eq(S.leadText663(D(2026, 12, 12, 16, 8, 3), now, "fr"), "Départ dans 1 h 15", "délai de 1 h 15");
}

// ── 2. Heures et durées dans les 9 langues ──
eq(LANGS.map((l) => S.clockText663(10, 30, l)), ["10 h 30", "10:30 AM", "10:30", "10:30 Uhr", "10:30", "10:30", "오전 10시 30분", "10時30分", "10:30"], "10 h 30 dans les 9 langues");
eq(LANGS.map((l) => S.clockText663(15, 0, l)), ["15 h", "3:00 PM", "15:00", "15:00 Uhr", "15:00", "15:00", "오후 3시", "15時", "15:00"], "15 h dans les 9 langues");
eq(S.clockText663(0, 5, "fr"), "0 h 05", "0 h 05");
eq(S.clockText663(0, 0, "en"), "12:00 AM", "minuit en anglais");
eq(S.clockText663(24, 0, "fr"), "", "heure impossible");
eq([30, 60, 90, 120, 180, 300].map((m) => S.durationText663(m, "fr")), ["30 min", "1 h", "1 h 30", "2 h", "3 h", "5 h"], "durées en français");
eq(S.durationText663(90, "en"), "1 h 30 min", "1 h 30 en anglais");
for (const l of LANGS) {
  const txt = S.slotText663({ start: D(2026, 12, 13, 10, 30), durationMinutes: 90, now, lang: l });
  ok(txt.length > 12 && !txt.includes("form663_") && !txt.includes("{"), `créneau complet en ${l} : ${txt}`);
  ok(Object.keys(APP_663[l]).length === Object.keys(APP_663.fr).length, `mêmes clés en ${l}`);
  for (const k of Object.keys(APP_663.fr)) ok(String(APP_663[l][k] || "").trim().length > 0, `${l}.${k} non vide`);
}
eq(S.w663("xx", "form663_today"), "Aujourd'hui", "langue inconnue → français (langue par défaut du site)");
eq(S.w663("fr", "pm663_too_far_body", { km: 312, max: 250 }), "Cette demande est à 312 km de toi. Tu peux postuler jusqu'à 250 km.", "refus « trop loin » : distance et limite");

// ── 2 bis. D12 du contrôle de ZOE : l'heure française comme dans l'app, et jamais coupée (contrôles STRICTS) ──
{
  const strict = (a, b, m) => { assert.strictEqual(a, b, `[${TZ}] ${m}`); n++; };
  strict(S.clockText663(17, 54, "fr"), `17${NB}h${NB}54`, "17 h 54 : espaces insécables");
  strict(S.clockText663(17, 0, "fr"), `17${NB}h`, "17 h sans minutes");
  strict(S.clockText663(9, 5, "fr"), `9${NB}h${NB}05`, "9 h 05 : minutes sur deux chiffres, heure sans zéro");
  for (let h = 0; h < 24; h++) for (const m of [0, 1, 5, 30, 54, 59]) {
    const t = S.clockText663(h, m, "fr");
    ok(new RegExp(`^\\d{1,2}${NB}h(${NB}\\d{2})?$`).test(t) && !t.includes(" ") && !t.includes(":"), `heure française ${h}:${m} → « ${t} » sans espace sécable ni deux-points`);
  }
  // Les autres langues gardent leur format : aucune insécable, mêmes textes qu'avant.
  strict(JSON.stringify(LANGS.slice(1).map((l) => S.clockText663(17, 54, l))), JSON.stringify(["5:54 PM", "17:54", "17:54 Uhr", "17:54", "17:54", "오후 5시 54분", "17時54分", "17:54"]), "17 h 54 dans les 8 autres langues : inchangé");
  // Le créneau complet : l'heure ne peut plus se couper, même sans slotNoBreak663.
  const full = S.slotText663({ start: D(2026, 12, 13, 10, 30), durationMinutes: 60, now, lang: "fr" });
  ok(full.includes(`10${NB}h${NB}30–11${NB}h${NB}30`), `créneau : heures insécables (${full})`);
  ok(!/\d h/.test(full.split(" · ")[1]), "créneau : aucune espace sécable dans les heures");
  // Horaires « HH:MM » d'une garde (timeFrom / timeTo).
  strict(S.hmText663("09:00", "fr"), `9${NB}h`, "« 09:00 » → 9 h");
  strict(S.hmText663("18:30", "fr"), `18${NB}h${NB}30`, "« 18:30 » → 18 h 30");
  strict(S.hmText663("18:30", "es"), "18:30", "espagnol : inchangé");
  strict(S.hmText663("18:30", "en"), "18:30", "anglais : inchangé (format d'avant)");
  strict(S.hmText663("matin", "fr"), "matin", "texte illisible : rendu tel quel");
  strict(S.hmText663("", "fr"), "", "vide");
  // Échéances (réponse à une proposition, réservation à payer) : « 13 déc. à 17 h 54 ».
  const due = D(2026, 12, 13, 17, 54);
  strict(S.whenText663(due, "fr"), `13 déc. à${NB}17${NB}h${NB}54`, "échéance en français");
  strict(S.whenText663(D(2026, 12, 13, 17, 0), "fr"), `13 déc. à${NB}17${NB}h`, "échéance à l'heure pile");
  strict(S.whenText663(due, "fr", { weekday: true }), `dim. 13 déc. à${NB}17${NB}h${NB}54`, "échéance avec le jour de la semaine");
  strict(S.whenText663(due, "fr", { locale: "fr" }), `13 déc. à${NB}17${NB}h${NB}54`, "échéance : la locale donnée ne change rien en français");
  ok(!S.whenText663(due, "fr").includes(":"), "échéance française : plus de « 17:54 »");
  for (const l of LANGS.slice(1)) {
    const loc = l === "en" ? "en-US" : l; // 667 — « 5:54 PM », plus « 05:54 PM »
    strict(S.whenText663(due, l, { locale: loc }), due.toLocaleString(loc, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }), `échéance en ${l} : format local d'avant`);
    strict(S.whenText663(due, l, { weekday: true, locale: loc }), due.toLocaleString(loc, { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }), `échéance + jour en ${l} : format local d'avant`);
  }
  strict(S.whenText663(new Date("pas une date"), "fr"), "", "date illisible → vide");
  // Créneau d'une réservation (lib/timeSlot.ts) : français aligné, autres langues inchangées.
  strict(T.localizedTimeSlot("17:54", "fr"), `17${NB}h${NB}54`, "réservation « 17:54 » → 17 h 54");
  strict(T.localizedTimeSlot("5:54 PM", "fr"), `17${NB}h${NB}54`, "réservation « 5:54 PM » (format du serveur) → 17 h 54");
  strict(T.localizedTimeSlot("08:00", "fr"), `8${NB}h`, "réservation « 08:00 » → 8 h");
  strict(T.localizedTimeSlot("12:15 AM", "fr"), `0${NB}h${NB}15`, "réservation « 12:15 AM » → 0 h 15");
  strict(T.localizedTimeSlot("17:54", "en"), "5:54 PM", "anglais : inchangé");
  strict(JSON.stringify(["es", "de", "it", "pt", "ko", "ja", "pl"].map((l) => T.localizedTimeSlot("7:05 PM", l))), JSON.stringify(Array(7).fill("19:05")), "7 autres langues : « 19:05 », inchangé");
  strict(T.localizedTimeSlot("morning", "fr"), "Matin", "créneau nommé : inchangé");
  strict(T.localizedTimeSlot("All Day", "fr"), "Toute la journée", "« All Day » : inchangé");
  strict(T.localizedTimeSlot("vers midi", "fr"), "vers midi", "texte libre : rendu tel quel");
  strict(T.localizedTimeSlot("", "fr"), "", "vide");
}

eq(S.slotNoBreak663("Demain, dimanche 13 décembre · 10 h 30–11 h 30 · 1 h"), "Demain, dimanche 13 décembre · 10\u00a0h\u00a030–\u206011\u00a0h\u00a030 · 1\u00a0h", "les heures et la durée ne se coupent pas");
eq(S.slotNoBreak663(""), "", "texte vide");

// ── 3. Jour LOCAL (le défaut du calendrier : `new Date().toISOString().slice(0, 10)` = jour UTC) ──
{
  const justAfterMidnight = D(2026, 12, 13, 0, 30);
  eq(S.localDay663(justAfterMidnight), "2026-12-13", "à 0 h 30 le 13, aujourd'hui = le 13");
  if (TZ === "Europe/Madrid") eq(justAfterMidnight.toISOString().slice(0, 10), "2026-12-12", "(le jour UTC dit encore le 12 : c'était le défaut)");
  const evening = D(2026, 12, 12, 19, 0);
  eq(S.localDay663(evening), "2026-12-12", "à 19 h le 12, aujourd'hui = le 12");
  if (TZ === "America/Chicago") eq(evening.toISOString().slice(0, 10), "2026-12-13", "(à Dallas le jour UTC dit déjà le 13 : c'était le défaut)");
  eq(S.dayPlus663(D(2026, 12, 31, 23, 59), 1), "2027-01-01", "demain, le 31 décembre");
  eq(S.dayKind663("2026-12-12", now), "today", "aujourd'hui");
  eq(S.dayKind663("2026-12-13", now), "tomorrow", "demain");
  eq(S.dayKind663("2026-12-20", now), "other", "autre jour");
  eq(S.dayKind663("", now), "", "pas de jour");
  eq(S.parseDay663("2026-02-30"), null, "30 février : pas un jour");
  eq(S.dayDiff663(D(2026, 3, 28, 23, 0), D(2026, 3, 29, 1, 0)), 1, "changement d'heure : 1 jour d'écart");
}

// ── 4. Départ choisi, départ passé ──
{
  same(S.walkStartAt663({ day: "2026-12-13", mode: "at", time: "10:30", now }), D(2026, 12, 13, 10, 30), "jour + heure choisie");
  eq(S.walkStartAt663({ day: "2026-12-13", mode: "at", time: "", now }), null, "heure manquante → rien");
  eq(S.walkStartAt663({ day: "", mode: "at", time: "10:30", now }), null, "jour manquant → rien");
  eq(S.walkStartAt663({ day: "2026-12-13", mode: "", time: "10:30", now }), null, "aucun choix d'heure → rien (l'heure est obligatoire)");
  same(S.walkStartAt663({ day: "2026-12-12", mode: "asap", time: "", now }), D(2026, 12, 12, 15, 10), "dès que possible");
  same(S.walkStartAt663({ day: "2026-12-12", mode: "in30", time: "", now }), D(2026, 12, 12, 15, 25), "dans 30 min");
  // Le cas réel du 12/12 : publication à 14 h 53 min 03 avec un départ à 14 h 52.
  ok(S.walkStartPast663(S.walkStartAt663({ day: "2026-12-12", mode: "at", time: "14:52", now }), now), "14 h 52 choisi à 14 h 53 : départ passé, rien ne part");
  ok(S.walkStartPast663(S.walkStartAt663({ day: "2026-12-12", mode: "at", time: "14:53", now }), now), "14 h 53 choisi à 14 h 53 min 03 : passé aussi");
  ok(!S.walkStartPast663(S.walkStartAt663({ day: "2026-12-12", mode: "at", time: "14:54", now }), now), "14 h 54 : à venir");
  ok(!S.walkStartPast663(S.walkStartAt663({ day: "2026-12-12", mode: "asap", time: "", now }), now), "dès que possible n'est jamais passé");
  ok(!S.walkStartPast663(null, now), "sans départ : pas « passé »");
  // « Dès que possible » est recalculé à l'envoi : 7 minutes plus tard, l'heure a avancé.
  same(S.walkStartAt663({ day: "2026-12-12", mode: "asap", time: "", now: D(2026, 12, 12, 15, 0, 10) }), D(2026, 12, 12, 15, 20), "recalculé à l'envoi");
}

// ── 5. Dates envoyées au serveur ──
{
  const start = D(2026, 12, 13, 10, 30);
  const sent = S.walkDatesToSend663(start, 60);
  eq(sent.dayOnly, false, "promenade : dayOnly false");
  same(new Date(sent.startDate), start, "startDate = l'instant réel du départ");
  same(new Date(sent.endDate), D(2026, 12, 13, 11, 30), "endDate = départ + durée");
  eq([sent.startDay, sent.endDay, sent.walkDurationMinutes], ["2026-12-13", "2026-12-13", 60], "jours locaux et durée");
  ok(/Z$/.test(sent.startDate), "instant écrit en UTC");
  if (TZ === "Europe/Madrid") eq(sent.startDate, "2026-12-13T09:30:00.000Z", "10 h 30 à Pego = 09:30 UTC");
  if (TZ === "America/Chicago") eq(sent.startDate, "2026-12-13T16:30:00.000Z", "10 h 30 à Dallas = 16:30 UTC");
  if (TZ === "Asia/Seoul") eq(sent.startDate, "2026-12-13T01:30:00.000Z", "10 h 30 à Séoul = 01:30 UTC");
  const night = S.walkDatesToSend663(D(2026, 12, 12, 23, 30), 60);
  eq([night.startDay, night.endDay], ["2026-12-12", "2026-12-13"], "créneau qui passe minuit : la fin est le lendemain");
  eq(S.walkDatesToSend663(null, 60), null, "sans départ : rien");
  eq(S.walkDatesToSend663(start, 0), null, "sans durée : rien");
  eq(S.walkDatesToSend663(start, 50), null, "durée refusée par le serveur (multiple de 15)");
  eq(S.dayOnlyDatesToSend663("2026-12-14", "2026-12-18"), { startDate: "2026-12-14T00:00:00.000Z", endDate: "2026-12-18T00:00:00.000Z", dayOnly: true, startDay: "2026-12-14", endDay: "2026-12-18" }, "garde : minuit UTC + jours locaux + dayOnly");
  eq(S.dayOnlyDatesToSend663("2026-12-14", "").endDay, "2026-12-14", "fin absente = le même jour");
  eq(S.dayOnlyDatesToSend663("2026-12-18", "2026-12-14"), null, "fin avant le début : rien");
  eq(S.dayOnlyDatesToSend663("14/12/2026", "2026-12-18"), null, "jour illisible : rien");
}

// ── 6. Demande reçue du serveur ──
{
  const walk = { startDate: "2026-12-13T09:30:00.000Z", endDate: "2026-12-13T10:30:00.000Z", walkDurationMinutes: 60, dayOnly: false, serviceTypes: ["dog_walking"] };
  const at = new Date("2026-12-12T13:53:00.000Z");
  if (TZ === "Europe/Madrid") {
    eq(S.slotOfPost663(walk, { now: at, lang: "fr" }), "Demain, dimanche 13 décembre · 10 h 30–11 h 30 · 1 h", "instant réel affiché à l'heure du lieu (Pego)");
    eq(S.hourSlot663(walk, { now: at, lang: "fr" }), "Demain, dimanche 13 décembre · 10 h 30–11 h 30 · 1 h", "demande d'un jour avec une heure → créneau");
    eq(S.slotOfPost663({ startDate: "2026-12-12T22:45:00.000Z", walkDurationMinutes: 60, dayOnly: false }, { now: new Date("2026-12-12T21:00:00.000Z"), lang: "fr" }),
      "Aujourd'hui, samedi 12 décembre · 23 h 45–0 h 45 (dim. 13 déc.) · 1 h", "passage de minuit à Pego");
    eq(S.slotOfPost663({ startDate: "2026-12-12T23:30:00.000Z", walkDurationMinutes: 30, dayOnly: false }, { now: new Date("2026-12-12T23:10:00.000Z"), lang: "fr" }),
      "Aujourd'hui, dimanche 13 décembre · 0 h 30–1 h · 30 min", "« aujourd'hui » = le jour du lieu (le 13), pas le 12 UTC");
  }
  if (TZ === "America/Chicago") {
    eq(S.slotOfPost663({ startDate: "2026-12-12T22:45:00.000Z", walkDurationMinutes: 60, dayOnly: false }, { now: new Date("2026-12-12T21:00:00.000Z"), lang: "en" }),
      "Today, Saturday, December 12 · 4:45 PM–5:45 PM · 1 h", "même instant vu de Dallas");
  }
  eq(S.slotOfPost663({ startDate: "2026-12-15T00:00:00.000Z", dayOnly: true, startDay: "2026-12-15" }, { now: at, lang: "fr" }), "Mardi 15 décembre · dans la journée", "jour seul : le jour dit par la demande, dans tous les fuseaux");
  eq(S.slotOfPost663({ startDate: null }, { now: at, lang: "fr" }), "", "sans date : rien");
  eq(S.slotOfPost663(null, { now: at, lang: "fr" }), "", "sans demande : rien");
  ok(S.hasRealHour663(walk), "dayOnly false → vraie heure");
  ok(!S.hasRealHour663({ startDate: "2026-12-15T00:00:00.000Z", dayOnly: true }), "dayOnly true → jour seul");
  ok(!S.hasRealHour663({ startDate: "2026-12-15T00:00:00.000Z" }), "dayOnly inconnu + minuit UTC → jour seul (anciennes demandes du site)");
  ok(S.hasRealHour663({ startDate: "2026-12-15T09:00:00.000Z" }), "dayOnly inconnu + heure → vraie heure");
  eq(S.hourSlot663({ startDate: "2026-12-15T00:00:00.000Z", dayOnly: true, startDay: "2026-12-15" }, { now: at, lang: "fr" }), "", "jour seul : l'écran garde ses dates");
  eq(S.hourSlot663({ startDate: "2026-12-14T08:00:00.000Z", endDate: "2026-12-18T19:00:00.000Z", dayOnly: false }, { now: at, lang: "fr" }), "", "garde de plusieurs jours : l'écran garde ses dates");
  eq(S.hourSlot663({ ...walk, dateMode: "approx" }, { now: at, lang: "fr" }), "", "période approximative : l'écran garde ses dates");
  eq(S.hourSlot663({ ...walk, dateMode: "tbd" }, { now: at, lang: "fr" }), "", "dates à prévoir : l'écran garde ses dates");
  ok(S.hourSlot663({ startDate: "2026-12-13T09:30:00.000Z", endDate: "2026-12-13T17:30:00.000Z", dayOnly: false }, { now: at, lang: "fr" }).includes("8 h"), "garde en journée avec heures (8 h) → créneau");
}

// ── 7. « Dès que possible » : même règle que le serveur (backend/src/utils/pastStart663.suggestedStart) ──
// Règle du cahier : départ 15 min après la publication, arrondi aux 5 minutes SUPÉRIEURES. Depuis le lot FINITIONS le
// serveur compte lui aussi la minute entamée (15:20:30 → 15:25) : app, site et serveur donnent la MÊME heure.
{
  const require = createRequire(import.meta.url);
  const back = join(here, "..", "..", "backend", "src", "utils", "pastStart663.js");
  for (let i = 0; i < 400; i++) {
    const t = new Date(Date.UTC(2026, 11, 12, 13, 0, 0) + i * 47123); // toutes les 47 s pendant ~5 h
    const site = S.asapStart663(t).getTime();
    assert.ok(site - t.getTime() >= 15 * 60000 && site - t.getTime() < 20 * 60000, `[${TZ}] dès que possible : entre 15 et 20 min devant (${t.toISOString()})`);
    assert.equal(site % (5 * 60000), 0, `[${TZ}] dès que possible : sur une minute multiple de 5`);
    if (existsSync(back)) assert.equal(site, require(back).suggestedStart(t).getTime(), `[${TZ}] dès que possible : site ≠ serveur à ${t.toISOString()}`);
  }
  n++;
  if (TZ === "UTC" && !existsSync(back)) console.log("(serveur absent : comparaison avec pastStart663 non faite)");
}

// ── 8. Lot FINITIONS — cas du test de l'app (frontend/test/slot663_finitions_test.dart) ──
{
  const now8 = D(2026, 12, 12, 17, 0); // samedi 12 décembre, 17 h
  const at8 = { now: now8, lang: "fr" };
  // slotOfPost663 — jour seul + heure de départ (formulaire court du site)
  eq(S.slotOfPost663({ startDate: "2026-12-13T00:00:00.000Z", dayOnly: true, startDay: "2026-12-13", timeFrom: "10:30", walkDurationMinutes: 60 }, at8),
    "Demain, dimanche 13 décembre · 10 h 30–11 h 30 · 1 h", "jour seul + 10:30, promenade 1 h → le créneau, plus « dans la journée »");
  eq(S.slotOfPost663({ startDate: "2026-12-15T00:00:00.000Z", dayOnly: true, startDay: "2026-12-15", timeFrom: "9:00", timeTo: "18:30" }, at8),
    "Mardi 15 décembre · 9 h–18 h 30 · 9 h 30", "jour seul + 9:00 → 18:30 (garde en journée, timeTo)");
  ok(S.slotOfPost663({ startDate: "2026-12-15T00:00:00.000Z", dayOnly: true, startDay: "2026-12-15" }, at8).endsWith("dans la journée"), "jour seul SANS heure → inchangé");
  ok(S.slotOfPost663({ startDate: "2026-12-15T00:00:00.000Z", dayOnly: true, timeFrom: "25:99" }, at8).endsWith("dans la journée"), "heure illisible ignorée");
  eq(S.slotOfPost663({ startDate: "2026-12-13T00:00:00.000Z", dayOnly: true, startDay: "2026-12-13", timeFrom: "10:30" }, at8), "Demain, dimanche 13 décembre · 10 h 30", "jour seul + heure, sans durée ni fin : l'heure de départ seule");
  eq(S.slotOfPost663({ startDate: "2026-12-13T00:00:00.000Z", dayOnly: true, startDay: "2026-12-13", timeFrom: "10:30", timeTo: "09:00" }, at8), "Demain, dimanche 13 décembre · 10 h 30", "fin avant le début : ignorée");
  for (const l of LANGS) {
    const t = S.slotOfPost663({ startDate: "2026-12-13T00:00:00.000Z", dayOnly: true, startDay: "2026-12-13", timeFrom: "10:30", walkDurationMinutes: 30 }, { now: now8, lang: l });
    ok(t.length > 10 && !t.includes("{") && !t.includes("form663_"), `jour seul + heure en ${l} : ${t}`);
  }
  // slotShort663 — créneau court des cartes
  const start = D(2026, 12, 12, 18, 25);
  eq(S.slotShort663({ startDate: start.toISOString(), endDate: D(2026, 12, 12, 19, 25).toISOString(), dayOnly: false }, at8), "Aujourd'hui · 18 h 25–19 h 25", "aujourd'hui avec heure");
  eq(S.slotShort663({ startDate: start.toISOString(), walkDurationMinutes: 30 }, at8), "Aujourd'hui · 18 h 25–18 h 55", "aujourd'hui, promenade 30 min");
  eq(S.slotShort663({ startDate: D(2026, 12, 13, 10, 30).toISOString(), dayOnly: false }, at8), "Demain · 10 h 30", "demain, sans fin");
  eq(S.slotShort663({ startDate: D(2026, 12, 19, 9).toISOString(), endDate: D(2026, 12, 19, 10).toISOString() }, at8), "Sam. 19 déc. · 9 h–10 h", "plus tard : jour abrégé");
  eq(S.slotShort663({ startDate: "2026-12-15T00:00:00.000Z", dayOnly: true }, at8), "", "jour seul sans heure : vide (l'écran garde ses dates)");
  eq(S.slotShort663({ startDate: "2026-12-15T00:00:00.000Z", endDate: "2026-12-16T00:00:00.000Z" }, at8), "", "marqueur inconnu, dates à minuit UTC : vide");
  eq(S.slotShort663({ startDate: "2026-12-25" }, at8), "", "date écrite sans heure (« 2026-12-25 ») : vide");
  eq(S.slotShort663({ startDate: D(2026, 12, 15, 18).toISOString(), endDate: D(2026, 12, 18, 18).toISOString(), dayOnly: false }, at8), "", "24 h et plus : vide");
  eq(S.slotShort663({ startDate: "2026-12-12T00:00:00.000Z", dayOnly: true, startDay: "2026-12-12", timeFrom: "18:25", walkDurationMinutes: 60 }, at8), "Aujourd'hui · 18 h 25–19 h 25", "jour seul + heure (site) : l'heure choisie");
  for (const l of LANGS) {
    const t = S.slotShort663({ startDate: start.toISOString(), walkDurationMinutes: 60 }, { now: now8, lang: l });
    ok(t.includes(" · ") && !t.includes("form663_"), `créneau court en ${l} : ${t}`);
  }
  ok(S.slotShort663({ startDate: start.toISOString(), walkDurationMinutes: 60 }, { now: now8, lang: "en" }).startsWith("Today · "), "« Aujourd'hui » traduit en anglais");
  eq(S.slotShort663(null, at8), "", "sans demande : vide");
  // Lecture de l'heure (hmOf663) et « vraie heure » (slotHasRealHour663 de l'app)
  eq([S.hmOf663("10:30"), S.hmOf663("9:30"), S.hmOf663("9h30"), S.hmOf663(" 9 : 05 "), S.hmOf663("25:99"), S.hmOf663(""), S.hmOf663(null)], [[10, 30], [9, 30], [9, 30], [9, 5], null, null, null], "heures lues comme dans l'app");
  ok(S.hasRealHour663({ startDate: "2026-12-13T00:00:00.000Z", dayOnly: true, timeFrom: "10:30" }), "jour seul + timeFrom → vraie heure");
  ok(!S.hasRealHour663({ startDate: "2026-12-13T00:00:00.000Z", dayOnly: true, timeFrom: "25:99" }), "jour seul + heure illisible → pas d'heure");
  ok(!S.hasRealHour663({ startDate: "2026-12-25" }), "date sans « T » → pas d'heure");
  ok(S.hasRealHour663({ startDate: "2026-12-15T00:00:00.000Z", endDate: "2026-12-15T10:00:00.000Z" }), "marqueur inconnu, fin avec une heure → vraie heure");
  // Ce que le SITE affiche à la place des dates (hourSlot663) : jour seul + heure sur UN jour seulement.
  eq(S.hourSlot663({ startDate: "2026-12-13T00:00:00.000Z", endDate: "2026-12-13T00:00:00.000Z", dayOnly: true, startDay: "2026-12-13", endDay: "2026-12-13", timeFrom: "10:30", serviceTypes: ["dog_walking"] }, at8),
    "Demain, dimanche 13 décembre · 10 h 30", "promenade du formulaire court (un jour + une heure) → le créneau");
  eq(S.hourSlot663({ startDate: "2026-12-14T00:00:00.000Z", endDate: "2026-12-18T00:00:00.000Z", dayOnly: true, startDay: "2026-12-14", endDay: "2026-12-18", timeFrom: "09:00" }, at8), "", "garde de plusieurs jours avec des horaires : l'écran garde ses dates");
  eq(S.hourSlot663({ startDate: "2026-12-13T00:00:00.000Z", endDate: "2026-12-13T00:00:00.000Z", timeFrom: "10:30" }, at8), "Demain, dimanche 13 décembre · 10 h 30", "marqueur inconnu + minuit UTC + heure : l'heure choisie, jamais « 1 h » ou « 18 h » du fuseau");
  eq(S.hourSlot663({ startDate: "2026-12-13T00:00:00.000Z", endDate: "2026-12-13T00:00:00.000Z", dayOnly: true, startDay: "2026-12-13", endDay: "2026-12-13", timeFrom: "10:30", dateMode: "approx" }, at8), "", "période approximative : l'écran garde ses dates");
}

console.log(`${n} contrôles`);
