// 677 (LEO, 01/01/2027 — Daniel : « Oui, fais-le ») — LES PÉRIODES DU SITE = CELLES DE L'APP, langue par langue.
//   node scripts/test-dates677.mjs   (relancé sous 4 fuseaux)
//   1. les attentes écrites dans frontend/test/dates676_test.dart, relues dans le fichier de l'app ;
//   2. 36 périodes × 9 langues : textes SORTIS de la fonction dateRange651 de l'app (exécutée en Dart, intl 0.20.2), « maintenant » = 1er janvier 2027 ;
//   3. aucune autre façon d'écrire une période dans les pages.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { lib, LANGS } from "./hooks667.mjs";

const ZONES = ["America/Chicago", "Europe/Paris", "Asia/Tokyo", "America/Los_Angeles"];
const here = path.dirname(fileURLToPath(import.meta.url));
if (!process.env.DATES677_TZ) {
  let total = 0;
  for (const tz of ZONES) {
    const r = spawnSync(process.execPath, ["--no-warnings", fileURLToPath(import.meta.url)], { env: { ...process.env, TZ: tz, DATES677_TZ: tz }, encoding: "utf8" });
    if (r.status !== 0) { console.error(`ÉCHEC dans le fuseau ${tz}\n${r.stderr || r.stdout}`); process.exit(1); }
    total += Number(r.stdout.trim());
  }
  console.log(`test-dates677 : ${total} contrôles, 0 échec (${ZONES.length} fuseaux).`);
  process.exit(0);
}
const F = await lib("fmt667.ts"), P = await lib("postsFeed0512.ts"), H = await lib("hubText664.ts"), S = await lib("chatSystem667.ts"), M = await lib("preMeet667.ts");
let n = 0;
// 677 — les dates portent des espaces insécables (jamais coupées) : on compare les mots.
const mots = (v) => (typeof v === "string" ? v.replace(/\u00a0/g, " ").replace(/\u2060/g, "") : v);
const eq = (a, b, m) => { assert.equal(mots(a), mots(b), m); n++; };
const ok = (v, m) => { assert.ok(v, m); n++; };
const JAN = new Date(2027, 0, 1, 12), DEC = new Date(2026, 11, 28, 12);

// ── 1. Les attentes de l'app, lues dans son propre test ──
const dart = path.join(here, "../../frontend/test/dates676_test.dart");
ok(fs.existsSync(dart), "frontend/test/dates676_test.dart introuvable");
{
  const src = fs.readFileSync(dart, "utf8"), vu = new Set(); let lang = "";
  const re = /_lang\('(\w\w)'\)|expect\(\s*dateRange651\(([^()]*)\),\s*'([^']+)'/g;
  for (let m; (m = re.exec(src)); ) {
    if (m[1]) { lang = m[1]; continue; }
    const a = (k) => new RegExp(`${k}:\\s*'([^']+)'`).exec(m[2])?.[1] || "", now = /_dec2026/.test(m[2]) ? DEC : JAN;
    eq(F.range677(a("serviceDay"), a("endDay"), lang, { now }), m[3], `app, ${lang}`); vu.add(lang + m[3]);
  }
  ok(vu.size >= 10, `seulement ${vu.size} attentes lues dans le test de l'app : sa forme a changé`);
  const want = /want = <String, String>\{([^}]+)\}/.exec(src)[1]; let w = 0;
  for (const [, l, t] of want.matchAll(/'(\w\w)': '([^']+)'/g)) { eq(F.range677("2026-12-25", "2026-12-28", l, { now: JAN }), t, `app, table, ${l}`); w++; }
  eq(w, 5, "table de l'app");
}

// ── 2. Les sorties de l'app, 9 langues ──
const PERIODES = ["2027-01-09|2027-01-12", "2027-01-29|2027-02-02", "2026-12-25|2026-12-28", "2026-11-28|2026-12-02", "2026-12-30|2027-01-02", "2026-12-17|2026-12-17", "2027-01-10|2027-01-10", "2027-01-10|", "|2026-12-28", "2028-02-28|2028-03-01", "2027-03-01|2027-03-09", "2027-05-31|2027-06-01", "2027-01-03|2027-01-21", "2027-02-03|2027-02-21", "2027-03-03|2027-03-21", "2027-04-03|2027-04-21", "2027-05-03|2027-05-21", "2027-06-03|2027-06-21", "2027-07-03|2027-07-21", "2027-08-03|2027-08-21", "2027-09-03|2027-09-21", "2027-10-03|2027-10-21", "2027-11-03|2027-11-21", "2027-12-03|2027-12-21", "2026-01-03|2026-01-21", "2026-02-03|2026-02-21", "2026-03-03|2026-03-21", "2026-04-03|2026-04-21", "2026-05-03|2026-05-21", "2026-06-03|2026-06-21", "2026-07-03|2026-07-21", "2026-08-03|2026-08-21", "2026-09-03|2026-09-21", "2026-10-03|2026-10-21", "2026-11-03|2026-11-21", "2026-12-03|2026-12-21"];
const APP = {
  en: ["Jan 9 → 12", "Jan 29 → Feb 2", "Dec 25 → 28, 2026", "Nov 28 → Dec 2, 2026", "Dec 30, 2026 → Jan 2, 2027", "Dec 17, 2026", "Jan 10", "Jan 10", "Dec 28, 2026", "Feb 28 → Mar 1, 2028", "Mar 1 → 9", "May 31 → Jun 1", "Jan 3 → 21", "Feb 3 → 21", "Mar 3 → 21", "Apr 3 → 21", "May 3 → 21", "Jun 3 → 21", "Jul 3 → 21", "Aug 3 → 21", "Sep 3 → 21", "Oct 3 → 21", "Nov 3 → 21", "Dec 3 → 21", "Jan 3 → 21, 2026", "Feb 3 → 21, 2026", "Mar 3 → 21, 2026", "Apr 3 → 21, 2026", "May 3 → 21, 2026", "Jun 3 → 21, 2026", "Jul 3 → 21, 2026", "Aug 3 → 21, 2026", "Sep 3 → 21, 2026", "Oct 3 → 21, 2026", "Nov 3 → 21, 2026", "Dec 3 → 21, 2026"],
  fr: ["9 → 12 janv.", "29 janv. → 2 févr.", "25 → 28 déc. 2026", "28 nov. → 2 déc. 2026", "30 déc. 2026 → 2 janv. 2027", "17 déc. 2026", "10 janv.", "10 janv.", "28 déc. 2026", "28 févr. → 1 mars 2028", "1 → 9 mars", "31 mai → 1 juin", "3 → 21 janv.", "3 → 21 févr.", "3 → 21 mars", "3 → 21 avr.", "3 → 21 mai", "3 → 21 juin", "3 → 21 juil.", "3 → 21 août", "3 → 21 sept.", "3 → 21 oct.", "3 → 21 nov.", "3 → 21 déc.", "3 → 21 janv. 2026", "3 → 21 févr. 2026", "3 → 21 mars 2026", "3 → 21 avr. 2026", "3 → 21 mai 2026", "3 → 21 juin 2026", "3 → 21 juil. 2026", "3 → 21 août 2026", "3 → 21 sept. 2026", "3 → 21 oct. 2026", "3 → 21 nov. 2026", "3 → 21 déc. 2026"],
  es: ["9 → 12 ene", "29 ene → 2 feb", "25 → 28 dic 2026", "28 nov → 2 dic 2026", "30 dic 2026 → 2 ene 2027", "17 dic 2026", "10 ene", "10 ene", "28 dic 2026", "28 feb → 1 mar 2028", "1 → 9 mar", "31 may → 1 jun", "3 → 21 ene", "3 → 21 feb", "3 → 21 mar", "3 → 21 abr", "3 → 21 may", "3 → 21 jun", "3 → 21 jul", "3 → 21 ago", "3 → 21 sept", "3 → 21 oct", "3 → 21 nov", "3 → 21 dic", "3 → 21 ene 2026", "3 → 21 feb 2026", "3 → 21 mar 2026", "3 → 21 abr 2026", "3 → 21 may 2026", "3 → 21 jun 2026", "3 → 21 jul 2026", "3 → 21 ago 2026", "3 → 21 sept 2026", "3 → 21 oct 2026", "3 → 21 nov 2026", "3 → 21 dic 2026"],
  de: ["9. → 12. Jan.", "29. Jan. → 2. Feb.", "25. → 28. Dez. 2026", "28. Nov. → 2. Dez. 2026", "30. Dez. 2026 → 2. Jan. 2027", "17. Dez. 2026", "10. Jan.", "10. Jan.", "28. Dez. 2026", "28. Feb. → 1. März 2028", "1. → 9. März", "31. Mai → 1. Juni", "3. → 21. Jan.", "3. → 21. Feb.", "3. → 21. März", "3. → 21. Apr.", "3. → 21. Mai", "3. → 21. Juni", "3. → 21. Juli", "3. → 21. Aug.", "3. → 21. Sept.", "3. → 21. Okt.", "3. → 21. Nov.", "3. → 21. Dez.", "3. → 21. Jan. 2026", "3. → 21. Feb. 2026", "3. → 21. März 2026", "3. → 21. Apr. 2026", "3. → 21. Mai 2026", "3. → 21. Juni 2026", "3. → 21. Juli 2026", "3. → 21. Aug. 2026", "3. → 21. Sept. 2026", "3. → 21. Okt. 2026", "3. → 21. Nov. 2026", "3. → 21. Dez. 2026"],
  it: ["9 → 12 gen", "29 gen → 2 feb", "25 → 28 dic 2026", "28 nov → 2 dic 2026", "30 dic 2026 → 2 gen 2027", "17 dic 2026", "10 gen", "10 gen", "28 dic 2026", "28 feb → 1 mar 2028", "1 → 9 mar", "31 mag → 1 giu", "3 → 21 gen", "3 → 21 feb", "3 → 21 mar", "3 → 21 apr", "3 → 21 mag", "3 → 21 giu", "3 → 21 lug", "3 → 21 ago", "3 → 21 set", "3 → 21 ott", "3 → 21 nov", "3 → 21 dic", "3 → 21 gen 2026", "3 → 21 feb 2026", "3 → 21 mar 2026", "3 → 21 apr 2026", "3 → 21 mag 2026", "3 → 21 giu 2026", "3 → 21 lug 2026", "3 → 21 ago 2026", "3 → 21 set 2026", "3 → 21 ott 2026", "3 → 21 nov 2026", "3 → 21 dic 2026"],
  pt: ["9 → 12 de jan.", "29 de jan. → 2 de fev.", "25 → 28 de dez. de 2026", "28 de nov. → 2 de dez. de 2026", "30 de dez. de 2026 → 2 de jan. de 2027", "17 de dez. de 2026", "10 de jan.", "10 de jan.", "28 de dez. de 2026", "28 de fev. → 1 de mar. de 2028", "1 → 9 de mar.", "31 de mai. → 1 de jun.", "3 → 21 de jan.", "3 → 21 de fev.", "3 → 21 de mar.", "3 → 21 de abr.", "3 → 21 de mai.", "3 → 21 de jun.", "3 → 21 de jul.", "3 → 21 de ago.", "3 → 21 de set.", "3 → 21 de out.", "3 → 21 de nov.", "3 → 21 de dez.", "3 → 21 de jan. de 2026", "3 → 21 de fev. de 2026", "3 → 21 de mar. de 2026", "3 → 21 de abr. de 2026", "3 → 21 de mai. de 2026", "3 → 21 de jun. de 2026", "3 → 21 de jul. de 2026", "3 → 21 de ago. de 2026", "3 → 21 de set. de 2026", "3 → 21 de out. de 2026", "3 → 21 de nov. de 2026", "3 → 21 de dez. de 2026"],
  ko: ["1월 9일 → 12일", "1월 29일 → 2월 2일", "2026년 12월 25일 → 28일", "2026년 11월 28일 → 12월 2일", "2026년 12월 30일 → 2027년 1월 2일", "2026년 12월 17일", "1월 10일", "1월 10일", "2026년 12월 28일", "2028년 2월 28일 → 3월 1일", "3월 1일 → 9일", "5월 31일 → 6월 1일", "1월 3일 → 21일", "2월 3일 → 21일", "3월 3일 → 21일", "4월 3일 → 21일", "5월 3일 → 21일", "6월 3일 → 21일", "7월 3일 → 21일", "8월 3일 → 21일", "9월 3일 → 21일", "10월 3일 → 21일", "11월 3일 → 21일", "12월 3일 → 21일", "2026년 1월 3일 → 21일", "2026년 2월 3일 → 21일", "2026년 3월 3일 → 21일", "2026년 4월 3일 → 21일", "2026년 5월 3일 → 21일", "2026년 6월 3일 → 21일", "2026년 7월 3일 → 21일", "2026년 8월 3일 → 21일", "2026년 9월 3일 → 21일", "2026년 10월 3일 → 21일", "2026년 11월 3일 → 21일", "2026년 12월 3일 → 21일"],
  ja: ["1月9日 → 12日", "1月29日 → 2月2日", "2026年12月25日 → 28日", "2026年11月28日 → 12月2日", "2026年12月30日 → 2027年1月2日", "2026年12月17日", "1月10日", "1月10日", "2026年12月28日", "2028年2月28日 → 3月1日", "3月1日 → 9日", "5月31日 → 6月1日", "1月3日 → 21日", "2月3日 → 21日", "3月3日 → 21日", "4月3日 → 21日", "5月3日 → 21日", "6月3日 → 21日", "7月3日 → 21日", "8月3日 → 21日", "9月3日 → 21日", "10月3日 → 21日", "11月3日 → 21日", "12月3日 → 21日", "2026年1月3日 → 21日", "2026年2月3日 → 21日", "2026年3月3日 → 21日", "2026年4月3日 → 21日", "2026年5月3日 → 21日", "2026年6月3日 → 21日", "2026年7月3日 → 21日", "2026年8月3日 → 21日", "2026年9月3日 → 21日", "2026年10月3日 → 21日", "2026年11月3日 → 21日", "2026年12月3日 → 21日"],
  pl: ["9 → 12 sty", "29 sty → 2 lut", "25 → 28 gru 2026", "28 lis → 2 gru 2026", "30 gru 2026 → 2 sty 2027", "17 gru 2026", "10 sty", "10 sty", "28 gru 2026", "28 lut → 1 mar 2028", "1 → 9 mar", "31 maj → 1 cze", "3 → 21 sty", "3 → 21 lut", "3 → 21 mar", "3 → 21 kwi", "3 → 21 maj", "3 → 21 cze", "3 → 21 lip", "3 → 21 sie", "3 → 21 wrz", "3 → 21 paź", "3 → 21 lis", "3 → 21 gru", "3 → 21 sty 2026", "3 → 21 lut 2026", "3 → 21 mar 2026", "3 → 21 kwi 2026", "3 → 21 maj 2026", "3 → 21 cze 2026", "3 → 21 lip 2026", "3 → 21 sie 2026", "3 → 21 wrz 2026", "3 → 21 paź 2026", "3 → 21 lis 2026", "3 → 21 gru 2026"],
};
eq(Object.keys(APP).sort().join(), [...LANGS].sort().join(), "9 langues");
for (const l of LANGS) PERIODES.forEach((p, i) => { const [a, b] = p.split("|"); eq(F.range677(a, b, l, { now: JAN }), APP[l][i], `${l} ${p}`); });

// ── Une date ne se coupe jamais : la seule espace ordinaire est celle qui suit la flèche ; en coréen et japonais, signes tenus. ──
for (const l of LANGS) for (const weekday of [false, true]) for (const p of PERIODES) {
  const [a, b] = p.split("|"), t = F.range677(a, b, l, { now: JAN, weekday }), deux = t.includes("→");
ok(!/\s/.test(t.replace("→ ", "").replace(/\u00a0/g, "")) && t.includes(" ") === deux, `${l} ${p} : « ${t} »`);
  if (/^(ko|ja)$/.test(l)) ok(!/[0-9\u3040-\u9fff\uac00-\ud7af][\u3040-\u9fff\uac00-\ud7af]|[\u3040-\u9fff\uac00-\ud7af][0-9]/.test(t), `${l} ${p} : deux signes non tenus « ${t} »`);
}
for (const [a, b] of [["Jeudi 7 janvier", "Jeudi 7_janvier"], ["Thursday, January 7", "Thursday, January_7"], ["Donnerstag, 7. Januar", "Donnerstag, 7._Januar"], ["quinta-feira, 7 de janeiro", "quinta-feira, 7_de_janeiro"]]) ok(F.solidDay677(a).replace(/\u00a0/g, "_") === b, `${a} → ${F.solidDay677(a)}`);

// ── Les portes d'entrée du site donnent le même texte ──
const A = "2027-01-09", B = "2027-01-12", Z = "T00:00:00.000Z";
for (const l of LANGS) {
  const w = APP[l][0];
  eq(F.daySpan667(A + Z, B + Z, l, { now: JAN }), w, `${l} dates du serveur`);
  eq(F.daySpan667("2027-01-08T20:00:00Z", "2027-01-12T20:00:00Z", l, { startDay: A, endDay: B, now: JAN }), w, `${l} le jour écrit l'emporte`);
  eq(P.dateSpan0512(A + Z, B + Z, F.locale667(l), JAN), w, `${l} cartes des demandes`);
  eq(M.contextDates667({ startDay: A, endDay: B, tbd: false }, l, JAN), w, `${l} rencontre gratuite`);
  const g = { id: "x", status: "paid", serviceDay: A, endDay: B, startDate: A + Z, endDate: B + Z, dayOnly: true };
  for (const withYear of [false, true]) {
    const t = mots(H.bookingWhen664(g, { now: JAN, lang: l, withYear }));
    ok(t.split(" → ").length === 2 && !/–|2027/.test(t), `${l} réservation : ${t}`);
    eq(t, F.range677(A, B, l, { now: JAN, weekday: true }), `${l} réservation`);
  }
  const t26 = F.range677("2026-12-25", "2026-12-28", l, { now: JAN, weekday: true });
  eq(t26.split("2026").length, 2, `${l} jour de la semaine, l'année une fois : ${t26}`);
}
eq(F.range677("2027-01-01", "2027-01-03", "fr", { now: JAN, weekday: true }), "ven. 1 janv. → dim. 3 janv.", "titre de la réservation");
eq(F.range677("2026-12-30", "2027-01-02", "fr", { now: JAN, weekday: true }), "mer. 30 déc. 2026 → sam. 2 janv. 2027", "deux années");
eq(F.range677("", "", "fr", { now: JAN }), "", "rien à lire");
eq(F.range677("2027-01-12", "2027-01-09", "fr", { now: JAN }), "12 janv.", "fin avant le début : le début, comme l'app");
const an = new Date().getFullYear(); // la conversation écrit toujours par rapport à aujourd'hui
eq(S.systemSlot667({ metadata: { kind: "payment_confirmed", bookingId: "a".repeat(24), serviceDay: `${an}-01-07`, endDay: `${an}-01-08` } }, "fr"), "7 → 8 janv.", "message du chat");

// ── 3. Une seule aide ──
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : /\.tsx?$/.test(e.name) ? [path.join(d, e.name)] : []));
for (const f of walk(path.join(here, "../src"))) {
  const s = fs.readFileSync(f, "utf8"), r = path.relative(here, f);
  ok(!/spanYears676|sep: " → "/.test(s), `${r} : ancienne écriture d'une période`);
  ok(!/\$\{(?:fmtDay|date667|day667|srvDay667|short|full)\([^`]*\} ?(?:–|→) ?\$\{/.test(s) || r.endsWith("fmt667.ts"), `${r} : une période écrite à la main, utiliser range677 / daySpan667`);
}
console.log(n);
