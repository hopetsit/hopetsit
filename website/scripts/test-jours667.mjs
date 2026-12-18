// 667 (LEO, 17/12/2026 — décision de Daniel : « 2 jours partout ») — le SEUL compte de jours du site (services620.stayDays667)
// contre le VRAI moteur (backend/src/utils/pricingEngine620 + dayRule667), service par service ; la réservation directe
// (10 h → 10 h) contre le même moteur ; et aucun autre calcul de jours dans le site.   node scripts/test-jours667.mjs
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { comp, lib, REPO, SITE } from "./hooks667.mjs";

process.env.DAY_RULE_667_FROM = "2026-01-01T00:00:00Z";
const need = createRequire(import.meta.url);
const engine = need(join(REPO, "backend/src/utils/pricingEngine620.js")), rule = need(join(REPO, "backend/src/utils/dayRule667.js"));
const S = await lib("services620.ts"), B = await lib("bookingEstimate.ts"), { dayOnlyDatesToSend663 } = await lib("slot663.ts");
const { datesNotes667 } = await import("../src/components/PostDatesEditor620.tsx"), { readDatesResult667 } = await lib("payState667.ts");
let n = 0; const eq = (a, b, m) => { assert.deepEqual(a, b, m); n += 1; }; const ok = (c, m) => { assert.ok(c, m); n += 1; };
const plus = (d, k) => new Date(Date.parse(`${d}T00:00:00Z`) + k * 864e5).toISOString().slice(0, 10);

// ── les exemples de Daniel, au moteur ET au site ──
eq(S.stayDays667("2026-12-18", "2026-12-20"), 2, "18 → 20 = 2 jours"); eq(S.stayDays667("2026-12-18", "2026-12-18"), 1, "un seul jour = 1"); eq(S.stayDays667("2026-12-20", "2026-12-18"), 0, "inversé"); eq(S.stayDays667("", "2026-12-18"), 0, "incomplet");
const paris = (a, b) => engine.quantityFor({ dateMode: "exact", dayOnly: false, startDate: a, endDate: b, serviceTypes: ["house_sitting"], location: { lat: 48.85, lng: 2.35 } }, "house_sitting").quantity;
eq(paris("2026-12-18T09:00:00Z", "2026-12-20T09:00:00Z"), 2, "18/12 10 h → 20/12 10 h = 2"); eq(paris("2026-12-18T17:00:00Z", "2026-12-20T09:00:00Z"), 2, "40 h = 2 tranches"); eq(paris("2026-12-18T09:00:00Z", "2026-12-20T17:00:00Z"), 3, "56 h = 3 tranches");

// ── toute demande que le site peut envoyer : même quantité, même unité que le serveur ──
for (const start of ["2026-12-18", "2026-03-27", "2026-10-23", "2026-02-27", "2026-12-30"]) for (let k = 0; k <= 40; k += 1) {
  const end = plus(start, k), sent = dayOnlyDatesToSend663(start, end);
  for (const service of ["house_sitting", "pet_sitting", "long_stay", "day_care", "home_visit", "dog_walking"]) for (const venue of ["owners_home", "sitters_home"]) for (const visitsPerDay of service === "home_visit" ? [1, 2] : [1]) {
    const srv = engine.quantityFor({ dateMode: "exact", serviceTypes: [service], houseSittingVenue: venue, visitsPerDay, ...sent }, service);
    const site = S.quantityFor620({ service, dateMode: "exact", startDate: start, endDate: end, visitsPerDay, venue });
    eq([site.quantity, site.unit], [srv.quantity, srv.unit], `${service} ${venue} ${start} → ${end}`);
  }
}
eq(S.quantityFor620({ service: "house_sitting", dateMode: "tbd" }).quantity, null, "dates à prévoir : rien");

// ── réservation directe : le site envoie 10 h → 10 h ; moteur compté à l'heure du lieu, changements d'heure compris ──
for (const [tz, at] of [["Europe/Paris", { lat: 48.85, lng: 2.35 }], ["America/Chicago", { lat: 32.78, lng: -96.8 }], ["Asia/Tokyo", { lat: 35.68, lng: 139.65 }]]) {
  process.env.TZ = tz;
  for (const start of ["2026-03-06", "2026-03-27", "2026-10-23", "2026-10-30", "2026-12-18"]) for (const k of [1, 2, 3, 7, 15]) {
    const win = B.bookingWindow({ role: "sitter", service: "house_sitting", startDate: start, startTime: "10:00", endDate: plus(start, k), pets: 1 });
    eq(S.stayDays667(start, plus(start, k)), rule.billedDays({ startDate: win.start, endDate: win.end, location: at }), `${tz} ${start} + ${k}`);
  }
}

// ── à l'écran, le compte est celui du SERVEUR, jamais le nôtre (la règle s'allume par un réglage au moment de publier) ──
const { billedLabel667 } = await lib("i18n/dates620.ts"), { publicEstimateBody2410 } = await lib("publicEstimate2410.ts");
const req = createRequire(join(SITE, "package.json")), React = req("react"), { renderToStaticMarkup } = req("react-dom/server"), { EstimateLine620 } = await comp("DateMode620.tsx");
const line = (p) => renderToStaticMarkup(React.createElement(EstimateLine620, { lang: "fr", dateMode: "exact", startDate: "2026-12-18", endDate: "2026-12-20", visitsPerDay: 1, ...p }));
ok(line({ service: "house_sitting" }).includes('data-estimate-kind="wait"') && !/\d jours?/.test(line({ service: "house_sitting" })), "garde : on attend le compte du serveur"); ok(/3 visites/.test(line({ service: "home_visit" })), "visites : inchangées"); ok(/3 jours/.test(line({ service: "day_care" })), "garderie : inchangée");
eq(billedLabel667("fr", { billing667: { quantity: 3, unit: "day", rule: "calendar" } }), "3 jours", "réglage éteint : l'ancien compte, tel quel"); eq(billedLabel667("fr", { billing667: { quantity: 2, unit: "night", rule: "slices24" } }), "2 nuits"); eq(billedLabel667("en", { billing667: { quantity: 1, unit: "day" } }), "1 day"); eq(billedLabel667("fr", { billing667: { quantity: null, unit: "day" } }), "", "dates à prévoir"); eq(billedLabel667("fr", {}), "", "ancien serveur : rien");
ok(publicEstimateBody2410({ serviceType: "house_sitting", startDate: "2026-12-18", endDate: "2026-12-20" }), "sans compte ni ville : on demande au serveur"); eq(publicEstimateBody2410({ serviceType: "home_visit", startDate: "2026-12-18", endDate: "2026-12-20" }), null, "autres services sans lieu : pas d'appel inutile");

// ── demande d'avant la règle, dates changées : la phrase du serveur est montrée ──
const said = "Nouveau calcul : une garde se paie par tranche de 24 h commencée. Ici : 2 jours.";
eq(datesNotes667("fr", readDatesResult667({ dayRuleChanged667: { days: 2, message: said } }), () => "", "EUR"), [said], "nouveau compte dit au propriétaire");

// ── aucun autre calcul de jours : seules ces lignes divisent une durée en jours ──
const ALLOWED = [/premiumExpiry/, /new Date\(d\)\.getTime\(\) - now/, /dayDiff663|Date\.UTC\(b\.getFullYear/, /daysBetween620|\(b - a\) \/ 86400000/];
const walk = (d) => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : /\.tsx?$/.test(f) ? [p] : []; });
for (const f of walk(join(SITE, "src"))) for (const l of readFileSync(f, "utf8").split("\n")) if (/\/ ?(864e5|86400000|\(24 ?\* ?3600)/.test(l) && !/^\s*(\/\/|\*)/.test(l)) { assert.ok(ALLOWED.some((r) => r.test(l)), `${f} : ${l.trim()}`); n += 1; }
console.log(`test-jours667 : ${n} contrôles, 0 échec (moteur du dépôt, 3 fuseaux).`);
