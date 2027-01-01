import * as __fs0512mod from "node:fs";
globalThis.__fs0512 = __fs0512mod;
// 05/12/2026 (LEO, audit premium) — erreurs « Proposer mon prix » par code, prix frais compris, proposition vue par
// le prestataire, « N prévenus · X candidats », liste courte des demandes (tri, dates), textes 9 langues.
//   node scripts/test-leo0512.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const here = path.dirname(fileURLToPath(import.meta.url));
const load = async (rel, stubs = "") => {
  const src = fs.readFileSync(path.join(here, "..", rel), "utf8").replace(/^import .*$/gm, "");
  const js = ts.transpileModule(stubs + src, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText;
  return import("data:text/javascript;base64," + Buffer.from(js).toString("base64"));
};
const err = await load("src/lib/offerErr0512.ts");
const rates = await load("src/lib/providerRates.ts");
const po = await load("src/lib/providerOffer0512.ts");
const reach = await load("src/lib/reach0512.ts");
const feed = await import("data:text/javascript;base64," + Buffer.from(ts.transpileModule(["src/lib/fmt667.ts", "src/lib/postsFeed0512.ts"].map((f) => fs.readFileSync(path.join(here, "..", f), "utf8").replace(/^import .*$/gm, "")).join("\n"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText).toString("base64"));
const cand = await load("src/lib/i18n/cand3110.ts");
const l = await load("src/lib/i18n/leo0512.ts");
const LANGS = ["fr", "en", "es", "de", "it", "pt", "pl", "ko", "ja"];
let n = 0;
// 677 — les dates portent des espaces insécables (jamais coupées) : on compare les mots.
const mots = (v) => (typeof v === "string" ? v.replace(/\u00a0/g, " ").replace(/\u2060/g, "") : v);
const span = (...a) => mots(feed.dateSpan0512(...a));
const ok = (name, fn) => { fn(); n++; console.log("OK    " + name); };

ok("table E : un message et une action par code, « réessaie » seulement réseau / 5xx", () => {
  const P = (c, s = 409, d = {}) => err.offerErrPlan0512(c, s, d);
  assert.deepEqual(P("OFFER_TOO_LOW", 400), { key: "offer_err_low", act: "none", hideLink: false, retry: false });
  assert.equal(P("OFFER_NOT_LOWER", 400).key, "offer_err_high");
  assert.equal(P("OFFER_INVALID", 400).key, "offer_err_invalid");
  assert.deepEqual(P("OFFER_LIMIT", 409, { reason: "pending" }), { key: "offer_err_wait", act: "field", hideLink: true, retry: false });
  assert.deepEqual(P("OFFER_LIMIT", 409, { reason: "max", max: 2 }), { key: "offer_err_max", act: "talk", hideLink: true, retry: false });
  assert.deepEqual(P("OFFER_LIMIT", 409, { reason: "negotiated" }), { key: "offer_err_agreed", act: "reload", hideLink: true, retry: false });
  assert.equal(P("OFFER_LIMIT", 409, {}).key, "offer_err_limit");
  assert.deepEqual(P("DATES_REQUIRED"), { key: "offer_err_dates", act: "dates", hideLink: false, retry: false });
  assert.deepEqual(P("OFFER_NO_PRICE"), { key: "offer_err_noprice", act: "talk", hideLink: true, retry: false });
  assert.deepEqual(P("OFFER_NO_PRICE", 409, { reason: "price_outdated" }), { key: "offer_err_outdated", act: "reload", hideLink: false, retry: false });
  assert.deepEqual(P("OFFER_REQUEST_CLOSED", 409, { reason: "started" }), { key: "offer_err_closed", act: "field", hideLink: true, retry: false });
  assert.deepEqual(P("OFFER_NOT_PENDING"), { key: "offer_err_gone", act: "reload", hideLink: true, retry: false });
  assert.equal(P("BLOCKED", 403).key, "offer_err_blocked");
  assert.equal(P("OFFER_DISABLED", 404).key, "offer_err_off");
  for (const c of ["NOT_FOUND", "FORBIDDEN", "INVALID_ID", "OWNER_REQUIRED"]) assert.equal(P(c, 404).key, "offer_err_missing", c);
  assert.equal(P("", 400).key, "offer_err_missing");
  for (const s of [null, 0, 500, 502, 503]) { const p = P("", s); assert.equal(p.key, "offer_err"); assert.equal(p.retry, true); }
  // Aucun refus définitif ne dit « réessaie ».
  for (const c of ["DATES_REQUIRED", "OFFER_NO_PRICE", "OFFER_REQUEST_CLOSED", "OFFER_NOT_PENDING", "OFFER_LIMIT", "BLOCKED", "OFFER_DISABLED"]) assert.equal(P(c).retry, false, c);
});

ok("chaque clé d'erreur existe dans les 9 langues, variables intactes et remplacées", () => {
  const keys = ["offer_err_invalid", "offer_err_wait", "offer_err_wait_nodate", "offer_err_max", "offer_err_agreed", "offer_err_dates", "offer_err_noprice", "offer_err_outdated", "offer_err_closed", "offer_err_gone", "offer_err_blocked", "offer_err_off", "offer_err_missing", "offer_err_reload", "offer_wait_until", "offer_choose_note", "choose_now", "prof_choose", "prof_back", "prof_note", "prof_fees", "prof_reviews", "prof_km"];
  const vars = { offer_err_invalid: ["example"], offer_err_wait: ["name", "date"], offer_err_wait_nodate: ["name"], offer_err_max: ["n", "name", "price"], offer_err_agreed: ["name"], offer_err_noprice: ["name"], offer_err_outdated: ["name"], offer_err_gone: ["name"], offer_err_blocked: ["name"], offer_wait_until: ["date"], offer_choose_note: ["price"], prof_choose: ["name"], prof_note: ["name"], prof_km: ["km"] };
  for (const lg of LANGS) for (const k of keys) {
    const v = cand.CAND3110[lg][k];
    assert.ok(v && v.trim(), `${lg}.${k}`);
    for (const x of vars[k] || []) assert.ok(v.includes(`{${x}}`), `${lg}.${k} {${x}}`);
    const out = cand.c3110(lg, k, { name: "Inès", date: "7 déc.", n: 2, price: "144,00 €", example: "90 €", km: 3 });
    assert.equal(/\{[a-z]+\}/.test(out), false, `${lg}.${k} → ${out}`);
  }
  // Le seul texte « réessaie » reste celui du réseau.
  assert.ok(/Réessaie/.test(cand.CAND3110.fr.offer_err));
  for (const k of keys) assert.equal(/Réessaie/.test(cand.CAND3110.fr[k]), false, k);
});

ok("prix frais compris : 20 %, 15 % pour un « Top », au centime", () => {
  assert.equal(rates.ownerPays0512(18), 21.6);
  assert.equal(rates.ownerPays0512(25), 30);
  assert.equal(rates.ownerPays0512(20, true), 23);
  assert.equal(rates.ownerPays0512(12.5, false), 15);
  assert.equal(rates.ownerPays0512(33.33), 40);
});

ok("proposition vue par le prestataire : dernière en attente non échue, gain = total ÷ (1 + taux)", () => {
  const now = Date.parse("2026-12-05T12:00:00Z");
  const app = (offers, extra = {}) => ({ status: "pending", pricing: { currency: "EUR", commissionRate: 0.2 }, priceOffer2211: { offers }, ...extra });
  assert.equal(po.pendingOffer0512(app([]), now), null);
  assert.equal(po.pendingOffer0512(app([{ status: "declined", amount: 90 }]), now), null);
  const p = po.pendingOffer0512(app([{ status: "declined", amount: 100 }, { status: "pending", amount: 91.8, currency: "eur", expiresAt: "2026-12-07T12:00:00Z" }]), now);
  // 663 (G7) — `currentNet` : ce que le prestataire reçoit au prix actuel (null ici : la candidature de test n'a pas de prix).
  assert.deepEqual(p, { amount: 91.8, currency: "EUR", expiresAt: "2026-12-07T12:00:00.000Z", net: 76.5, currentNet: null });
  assert.equal(po.pendingOffer0512(app([{ status: "pending", amount: 91.8, expiresAt: "2026-12-05T11:59:00Z" }]), now), null, "échue");
  // 663 (lot PRIX) — la proposition peut arriver APRÈS le choix (candidature « accepted », pas encore payée) : le
  // prestataire la voit et peut y répondre ; une candidature refusée ou annulée n'en montre jamais.
  assert.deepEqual(po.pendingOffer0512(app([{ status: "pending", amount: 91.8 }], { status: "accepted" }), now), { amount: 91.8, currency: "EUR", expiresAt: null, net: 76.5, currentNet: null }, "candidature déjà choisie : proposition visible (663)");
  // 663 (G7) — le prestataire lit d'abord ce qu'IL reçoit (76,50 €) puis son prix actuel (80,00 €), pas le total.
  assert.deepEqual(po.pendingOffer0512(app([{ status: "pending", amount: 91.8 }], { pricing: { currency: "EUR", commissionRate: 0.2, totalPrice: 96, netPayout: 80 } }), now), { amount: 91.8, currency: "EUR", expiresAt: null, net: 76.5, currentNet: 80 });
  assert.equal(po.pendingOffer0512(app([{ status: "pending", amount: 91.8 }], { status: "rejected" }), now), null, "candidature refusée");
  assert.equal(po.pendingOffer0512(app([{ status: "pending", amount: 91.8 }], { status: "cancelled" }), now), null, "candidature annulée");
  assert.equal(po.netFor0512(115, 0.15), 100);
  assert.equal(po.netFor0512(120, 5), 100, "taux absurde → 20 %");
});

ok("reach0512 : absent / illisible → rien ; sinon les chiffres du serveur", () => {
  assert.equal(reach.parseReach0512({}), null);
  assert.equal(reach.parseReach0512({ reach0512: null }), null);
  assert.equal(reach.parseReach0512({ reach0512: { candidates: 2 } }), null, "sans « notified » on n'invente rien");
  assert.equal(reach.parseReach0512({ reach0512: { notified: "abc" } }), null);
  assert.deepEqual(reach.parseReach0512({ reach0512: { notified: 0, candidates: 0, pending: 0 } }), { notified: 0, candidates: 0, pending: 0 });
  assert.deepEqual(reach.parseReach0512({ reach0512: { notified: 12, candidates: 2, pending: 1 } }), { notified: 12, candidates: 2, pending: 1 });
});

ok("demandes : tri du plus proche, distance inconnue en dernier ; dates en un seul format", () => {
  const list = [{ id: "a", k: null }, { id: "b", k: 7 }, { id: "c", k: 0.4 }, { id: "d", k: 7 }];
  assert.deepEqual(feed.sortByKm0512(list, (x) => x.k).map((x) => x.id), ["c", "b", "d", "a"]);
  const now = new Date("2026-12-05T12:00:00");
  assert.equal(span("2026-12-15T10:00:00", "2026-12-18T10:00:00", "fr-FR", now), "15 → 18 déc.");
  assert.equal(span("2026-12-15T10:00:00", "2026-12-15T18:00:00", "fr-FR", now), "15 déc.");
  assert.equal(span("2026-12-28T10:00:00", "2027-01-03T10:00:00", "fr-FR", now), "28 déc. 2026 → 3 janv. 2027");
  // 676 — une autre année ne s'écrit qu'une fois, comme dans l'app ; en coréen elle ouvre la date.
  assert.equal(span("2026-12-25T10:00:00", "2026-12-28T10:00:00", "fr-FR", new Date("2027-01-01T12:00:00")), "25 → 28 déc. 2026");
  assert.equal(span("2026-12-25T10:00:00", "2026-12-28T10:00:00", "ko-KR", new Date("2027-01-01T12:00:00")), "2026년 12월 25일 → 28일");
  assert.equal(span("", "", "fr-FR", now), "");
  // 667 — « jour seul » = minuit UTC : le jour choisi, dans tous les fuseaux (à Dallas, on lisait la veille).
  assert.equal(span("2026-12-24T00:00:00.000Z", "2026-12-27T00:00:00.000Z", "en-US", now), "Dec 24 → 27");
  assert.equal(span("2026-12-24T00:00:00.000Z", "2026-12-24T00:00:00.000Z", "en-US", now, true), "Dec 24");
  assert.equal(/\d+\/\d+\/\d+/.test(feed.dateSpan0512("2026-12-15", "2026-12-18", "en-GB", now)), false);
  assert.deepEqual(feed.viewerPoint0512({ location: { coordinates: [2.35, 48.85] } }), { lat: 48.85, lng: 2.35 });
  assert.deepEqual(feed.viewerPoint0512({ location: { lat: 48.85, lng: 2.35 } }), { lat: 48.85, lng: 2.35 });
  assert.equal(feed.viewerPoint0512({ location: { coordinates: [0, 0] } }), null);
  assert.equal(feed.viewerPoint0512(null), null);
});

ok("textes du lot (leo0512) : 9 langues, mêmes clés, variables intactes", () => {
  const keys = Object.keys(l.L0512.fr).sort();
  for (const lg of LANGS) {
    assert.deepEqual(Object.keys(l.L0512[lg]).sort(), keys, lg);
    for (const k of keys) {
      const fr = l.L0512.fr[k].match(/\{[a-z]+\}/g) || [];
      const v = l.L0512[lg][k];
      assert.ok(v.trim(), `${lg}.${k}`);
      for (const x of fr) assert.ok(v.includes(x), `${lg}.${k} ${x}`);
    }
  }
  assert.equal(l.l0512("fr", "you_get", { price: "600 €" }), "Tu reçois 600 €");
  assert.equal(l.l0512("xx", "km", { km: 2 }), "à 2 km");
});

ok("fil des demandes et tableau de bord : plus de J'aime/commentaire, plus d'emoji en guise d'icône, textes sans « (e) »", () => {
  const fs = globalThis.__fs0512;
  const posts = fs.readFileSync(new URL("../src/app/(site)/posts/page.tsx", import.meta.url), "utf8");
  assert.ok(!/toggleLikePost|addPostComment/.test(posts), "like/commentaire encore importés");
  assert.ok(!/icon="\p{Extended_Pictographic}/u.test(posts), "ResCell avec un emoji");
  assert.ok(!/ANIMAL_EMOJI/.test(posts), "emoji d'animal encore utilisé");
  // 668 (18/12) — la liste des demandes du tableau de bord vit dans components/dash668/FollowUp668.tsx.
  const dash = fs.readFileSync(new URL("../src/components/dash668/FollowUp668.tsx", import.meta.url), "utf8");
  assert.ok(dash.includes('"reach_cands_zero"'), "0 candidat : formulation dédiée");
  for (const lg of LANGS) for (const [k, v] of Object.entries(l.L0512[lg])) assert.ok(!/\(e\)|o\/a\b|\/a\b/.test(v), `${lg}.${k} : ${v}`);
});

console.log(`\n${n}/${n} OK`);
