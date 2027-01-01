// 667 (LEO, 17/12/2026 — Daniel : « on développe les USA, tout doit être américain et en USD ») : montants, dates, heures,
// distances, et le fuseau de la garde.   node scripts/test-us667.mjs   (relancé sous 4 fuseaux)
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { lib, LANGS } from "./hooks667.mjs";

const ZONES = ["America/Chicago", "Europe/Paris", "Asia/Tokyo", "America/Los_Angeles"];
if (!process.env.US667_TZ) {
  let total = 0;
  for (const tz of ZONES) {
    const r = spawnSync(process.execPath, ["--no-warnings", fileURLToPath(import.meta.url)], { env: { ...process.env, TZ: tz, US667_TZ: tz }, encoding: "utf8" });
    if (r.status !== 0) { console.error(`ÉCHEC dans le fuseau ${tz}\n${r.stderr || r.stdout}`); process.exit(1); }
    total += Number(r.stdout.trim());
  }
  console.log(`test-us667 : ${total} contrôles, 0 échec (${ZONES.length} fuseaux).`);
  process.exit(0);
}
const F = await lib("fmt667.ts");
const C = await lib("clock663.ts");
const H = await lib("hubText664.ts");
const P = await lib("ownerPrice661.ts");
let n = 0;
// 677 — les dates portent des espaces insécables (jamais coupées) : on compare les mots.
const mots = (v) => (typeof v === "string" ? v.replace(/\u00a0/g, " ").replace(/\u2060/g, "") : v);
const eq = (a, b, m) => { assert.strictEqual(mots(a), mots(b), `[${process.env.TZ}] ${m}`); n++; };
const sp = (s) => s.replace(/[  ]/g, " ");

// ── Montants ──
eq(F.money667(80, "USD", "en"), "$80.00", "80 $ : toujours les centimes");
eq(F.money667(80.5, "usd", "en"), "$80.50", "centimes");
eq(F.money667(1234, "USD", "en"), "$1,234.00", "milliers à l'américaine");
eq(F.money667(20, "USD", "en", { kind: "rate" }), "$20", "un tarif reste court, comme dans l'app");
eq(F.money667(20.5, "USD", "en", { kind: "rate" }), "$20.50", "tarif avec centimes");
eq(F.money667(12000, "KRW", "en"), "₩12,000", "won : jamais de centimes");
eq(F.money667(1200, "JPY", "ja", { cents: true }), "￥1,200", "yen : jamais de centimes");
eq(sp(F.money667(80, "EUR", "fr")), "80 €", "français inchangé");
eq(sp(F.money667(134.4, "EUR", "fr")), "134,40 €", "français, centimes");
eq(sp(F.money667(144, "EUR", "fr", { cents: true })), "144,00 €", "récapitulatif de paiement");
eq(sp(F.money667(80, "USD", "fr")), "80 $US", "dollars lus en français");
eq(F.money667(80, "EUR", "en"), "€80.00", "une réservation en euros reste en euros : la devise vient de la donnée");
eq(F.money667(NaN, "USD", "en"), "", "montant illisible : rien");
for (const l of LANGS) eq(/80/.test(F.money667(80, "USD", l)), true, `${l} : 80 $ lisible`);
eq(H.money664(80, "USD", "en"), "$80.00", "page Réservations");
eq(P.money661(80, "USD", "en"), "$80.00", "page Publier");
eq(F.symbol667("USD", "en"), "$", "symbole"); eq(F.symbol667("PLN", "pl"), "zł", "symbole zloty");
// ── Devise : celle du serveur, sinon celle du compte, « EUR » en tout dernier ──
const box = new Map();
globalThis.window = { localStorage: { getItem: (k) => box.get(k) ?? null, setItem: (k, v) => box.set(k, v), removeItem: (k) => box.delete(k) } };
eq(F.pickCurrency667(undefined, ""), "EUR", "rien de connu");
F.rememberAccountCurrency667("USD");
eq(F.pickCurrency667(undefined, null), "USD", "compte américain sans devise dans la donnée : USD, jamais EUR");
eq(F.pickCurrency667("GBP", "EUR"), "GBP", "la donnée l'emporte sur le compte");
F.rememberAccountCurrency667("n'importe quoi"); eq(F.accountCurrency667(), "USD", "valeur illisible ignorée");
// ── Dates ──
const N26 = new Date("2026-12-10T12:00:00Z"), N27 = new Date("2027-01-02T12:00:00Z");
eq(F.date667("2026-12-18T17:00:00Z", "en", { tz: "America/Chicago" }), "Dec 18, 2026", "date américaine");
eq(F.day667("2026-12-18", "en"), "Dec 18, 2026", "jour du calendrier, quel que soit le fuseau");
eq(F.srvDay667("2026-12-18T00:00:00.000Z", "en"), "Dec 18, 2026", "minuit UTC = le jour choisi (Dallas lisait « Dec 17 »)");
eq(F.srvDay667("2026-12-18", "en"), "Dec 18, 2026", "jour nu");
eq(F.srvDay667("2026-12-17T23:00:00.000Z", "en", { day: "2026-12-18" }), "Dec 18, 2026", "le jour écrit par le serveur l'emporte");
eq(F.daySpan667("2026-12-18T00:00:00.000Z", "2026-12-20T00:00:00.000Z", "en", { now: N27 }), "Dec 18 → 20, 2026", "période d'une autre année : l'année une fois");
eq(F.daySpan667("2026-12-18", "2026-12-20", "en", { now: N26 }), "Dec 18 → 20", "676 : rien dans l'année en cours");
eq(F.daySpan667("2026-12-28", "2027-01-03", "fr", { now: N27 }), "28 déc. 2026 → 3 janv. 2027", "676 : deux années, les deux écrites");
eq(F.daySpan667("2026-12-25", "2026-12-28", "ko", { now: N27 }), "2026년 12월 25일 → 28일", "676 : en coréen l'année ouvre la date");
eq(F.daySpan667("2026-12-18T00:00:00.000Z", "2026-12-20T00:00:00.000Z", "fr", { now: N27 }), "18 → 20 déc. 2026", "période en français");
eq(F.daySpan667("2026-12-18T00:00:00.000Z", "2026-12-18T00:00:00.000Z", "en", { now: N27 }), "Dec 18, 2026", "un seul jour");
eq(F.locale667("en"), "en-US", "anglais = américain");
// ── Heures, au lieu de la garde ──
eq(C.clockText663(16, 0, "en"), "4:00 PM", "16 h en anglais"); eq(C.clockText663(0, 5, "en"), "12:05 AM", "minuit cinq"); eq(C.clockText663(12, 0, "en"), "12:00 PM", "midi");
assert.deepEqual(F.hourMinute667("2026-12-18T22:00:00Z", "America/Chicago"), [16, 0]); n++;
assert.deepEqual(F.hourMinute667("2026-07-01T21:00:00Z", "America/Chicago"), [16, 0], "heure d'été"); n++;
const dallas = { id: "x", status: "paid", paymentStatus: "paid", dayOnly: false, serviceDay: "2026-12-18", endDay: "2026-12-18", timeSlot: "4:00 PM", timeZone661: "America/Chicago", startDate: "2026-12-18T22:00:00.000Z", date: "2026-12-18T22:00:00.000Z", endDate: "2026-12-18T23:00:00.000Z" };
eq(sp(H.bookingWhen664(dallas, { now: new Date("2026-12-17T20:00:00Z"), lang: "en" })).replace(/⁠/g, ""), "Tomorrow, Friday, December 18 · 4:00 PM–5:00 PM · 1 h", "réservation de Dallas lue de partout : 4:00 PM, heure de Dallas");
// ── Miles, pieds, livres : anglais ET États-Unis ──
F.rememberAccountCountry667("US");
eq(F.imperial667("en"), true, "compte américain, en anglais"); eq(F.imperial667("fr"), false, "même compte, site en français : km");
eq(F.units667("12 km away", "en"), "7.5 mi away", "12 km"); eq(F.units667("within 50 km", "en"), "within 31 mi", "50 km"); eq(F.units667("300 m", "en"), "984 ft", "300 m"); eq(F.units667("12 kg", "en"), "26 lb", "12 kg");
eq(F.units667("30 min · 1 h", "en"), "30 min · 1 h", "les minutes ne sont pas des mètres");
eq([10, 25, 50, 100, 250].map((k) => F.radius667(k, "en")).join(" "), "6 mi 16 mi 31 mi 62 mi 155 mi", "rayons de recherche en miles entiers"); eq(F.radius667(50, "fr"), "50 km", "rayon en km, site en français");
eq(F.quote667("Hi", "en"), "“Hi”", "guillemets américains"); eq(sp(F.quote667("Salut", "fr")), "« Salut »", "guillemets français");
eq(`Currency${F.colon667("en")}USD`, "Currency: USD", "deux-points collé en anglais"); eq(sp(`Devise${F.colon667("fr")}EUR`), "Devise : EUR", "espace avant le deux-points en français");
F.rememberAccountCountry667("GB"); eq(F.units667("12 km away", "en"), "12 km away", "compte britannique : km");
F.forgetAccount667(); eq(F.accountCurrency667(), "", "déconnexion : le compte suivant n'hérite de rien");
eq(F.imperial667("en"), /^America/.test(process.env.TZ), "sans compte : le fuseau du navigateur");
console.log(n);
