// 667 (LEO, 17/12/2026 — décision de Daniel : « Oui, l'appliquer ») — SUPPLÉMENT PAR ANIMAL d'une réservation directe, contre le
// vrai calcul du serveur (backend/src/utils/directPrice667) : une fois par animal au-delà du premier, jamais par jour, jamais deux
// fois, et annoncé au serveur seulement si la ligne est à l'écran.   node scripts/test-animaux667.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { comp, lib, LANGS, REPO, SITE } from "./hooks667.mjs";
let n = 0; const eq = (a, b, m) => { assert.deepEqual(a, b, m); n += 1; }; const ok = (c, m) => { assert.ok(c, m); n += 1; };
process.env.DAY_RULE_667_FROM = "2026-01-01T00:00:00Z";
const D = createRequire(import.meta.url)(join(REPO, "backend/src/utils/directPrice667.js"));
const X = await lib("extraPets667.ts"), api = await lib("api.ts"), { XPET667 } = await lib("i18n/xpet667.ts"), { providerRateLines } = await lib("providerRates.ts");
const sitter = { dailyRate: 28, weeklyRate: 170, extraPetRate: 5 }, place = { location: { lat: 48.85, lng: 2.35 }, country: "FR" };
const server = (days, petCount, currency = "EUR", rate = 0.2, who = sitter) => { const t = D.directTier({ provider: who, owner: place, serviceType: "house_sitting", houseSittingVenue: "owners_home", startDate: "2026-12-18T09:00:00.000Z", endDate: new Date(Date.parse("2026-12-18T09:00:00Z") + days * 864e5).toISOString() }); return D.directTotals({ basePrice: t.basePrice, currency, commissionRate: rate, extraPets: D.extraPetsFor({ provider: who, petCount, currency }) }); };

// ── les lignes retombent sur le total du serveur, quel que soit le nombre de jours et d'animaux ──
for (const days of [1, 2, 3, 7, 9, 34]) for (const pets of [1, 2, 3, 5]) for (const [cur, rate, who] of [["EUR", 0.2, sitter], ["USD", 0.15, { ...sitter, extraPetRate: 7.5 }], ["KRW", 0.2, { dailyRate: 30000, extraPetRate: 5000 }]]) {
  const b = server(days, pets, cur, rate, who), extra = X.extraOf667(b.extraPets), rows = X.priceRows667({ base: b.basePrice, fee: b.commission, sum: b.totalPrice, extra, isOwner: true });
  if (pets === 1) { eq(rows, [], "un seul animal : aucune ligne"); continue; }
  eq(rows.map((r) => r.key), ["service", "extra", "fee"], `${days} j, ${pets} animaux, ${cur}`); ok(Math.abs(rows.reduce((s, r) => s + r.amount, 0) - b.totalPrice) < 0.011, "les lignes font le total");
  eq(extra.total, who.extraPetRate * (pets - 1), "une fois par animal, jamais par jour"); eq(extra.count, pets - 1);
  const p = X.priceRows667({ base: b.basePrice, sum: b.netPayout, extra, isOwner: false }); eq(p.map((r) => r.key), ["service", "extra"], "gardien : ce qu'il touche, sans frais");
}
eq(X.priceRows667({ base: 56, fee: 5, sum: 99, extra: { count: 1, rate: 5, total: 5 }, isOwner: true }), [{ key: "extra", amount: 5 }], "un détail qui ne tombe pas juste n'est jamais montré");
for (const v of [null, undefined, {}, { count: 0, total: 5 }, { count: 1, total: 0 }, { count: "1", total: "5" }, "x"]) eq(X.extraOf667(v), null, "absent ou incohérent : aucune ligne");

// ── ce qui part au serveur ──
const sent = []; let reply = {}; globalThis.fetch = async (u, o) => { sent.push({ u: String(u), b: o.body ? JSON.parse(o.body) : null }); return new Response(JSON.stringify(reply), { status: 200, headers: { "Content-Type": "application/json" } }); };
reply = { direct: true, ownerTotal: 73.2, unitTotal: 56, commission: 12.2, currency: "EUR", quantity: 2, unit: "day", extraPets: { count: 1, rate: 5, total: 5 } };
const est = await api.estimateDirect667({ providerRole: "sitter", providerId: "s1", petCount: 2, serviceType: "house_sitting", startDate: "a", endDate: "b", houseSittingVenue: "owners_home" });
eq([sent[0].b.direct, sent[0].b.petCount, sent[0].b.providerRole], [true, 2, "sitter"], "l'aperçu dit combien d'animaux"); eq([est.total, est.base, est.fee, est.extra], [73.2, 56, 12.2, { count: 1, rate: 5, total: 5 }]);
reply = { booking: { id: "b1" } }; const input = { providerType: "sitter", providerId: "s1", petIds: ["1", "2"], serviceType: "house_sitting", serviceDate: "2026-12-18" };
await api.createBooking({ ...input, extraPet667: true }); eq(sent.at(-1).b.extraPet667, true, "ligne affichée : annoncée"); await api.createBooking({ ...input, extraPet667: false }); ok(!("extraPet667" in sent.at(-1).b), "pas affichée : rien, donc pas facturée"); await api.createBooking(input); ok(!("extraPet667" in sent.at(-1).b));
reply = { agreement: { canPay: true, pricing: { basePrice: 56, platformFee: 12.2, totalPrice: 73.2, currency: "EUR", extraPets: { count: 1, rate: 5, total: 5 } } } }; eq((await api.getBookingRecap667("b1")).extra, { count: 1, rate: 5, total: 5 }, "récapitulatif avant de payer");
reply = { agreement: { canPay: false, pricing: { totalPrice: 73.2 } } }; eq(await api.getBookingRecap667("b1"), null, "rien à payer : pas de récapitulatif");
const page = readFileSync(join(SITE, "src/app/(site)/book/[providerType]/[providerId]/page.tsx"), "utf8"); ok(/extraPet667: !!est\?\.extra/.test(page) && /est\?\.extra && <PriceRows667/.test(page), "même condition pour la ligne et pour l'envoi"); ok(/petCount\]\.join/.test(page), "relancé quand le choix des animaux change");

// ── à l'écran, 9 langues ──
const req = createRequire(join(SITE, "package.json")), React = req("react"), { renderToStaticMarkup } = req("react-dom/server"), { PriceRows667 } = await comp("PriceRows667.tsx");
const b = server(2, 2), extra = X.extraOf667(b.extraPets), rows = X.priceRows667({ base: b.basePrice, fee: b.commission, sum: b.totalPrice, extra, isOwner: true });
for (const l of LANGS) { const t = renderToStaticMarkup(React.createElement(PriceRows667, { rows, extra, currency: "EUR", lang: l })).replace(/<[^>]+>/g, "|"); ok(t.includes(X.x667(l, "xpet_line", 1)) && t.includes("+ ") && !/\{n\}|undefined|NaN/.test(t), `${l} : ${t}`); ok(X.x667(l, "xpet_once").length > 10 && Object.keys(XPET667[l]).length === 6, l); }
ok(X.x667("fr", "xpet_line", 1) === "Animal supplémentaire × 1", "les mots de Daniel"); ok(!/jour/i.test(X.x667("fr", "xpet_once")), "jamais « par jour »");
eq(providerRateLines("sitter", sitter).at(-1).key, "extra", "fiche gardien"); eq(providerRateLines("walker", { walkRates: [{ durationMinutes: 30, basePrice: 9, enabled: true }], extraPetRate: 3 }).at(-1), { key: "extra", labelKey: "prov_rate_extra_pet", value: 3 }, "fiche promeneur : facturé, donc montré");

// ── tarif par visite : facturé (directVisit), donc affiché ; « jours × tarif » : juste, ou rien ──
const { providerFrom } = await lib("providerRates.ts"), { rateSourceOf } = await lib("publicProvider607.ts"), { exactTimes667 } = await lib("services620.ts");
eq(providerRateLines("sitter", { visitRate: 12 }), [{ key: "visit", labelKey: "prov_rate_visit_30", value: 12 }], "30 minutes par défaut"); eq(providerRateLines("sitter", { visitRate: 20, visitDurationMinutes: 60 })[0].labelKey, "prov_rate_visit_60"); eq(providerFrom("sitter", { visitRate: 12 }), { value: 12, unitKey: "unit_visit" }, "gardien de visites seulement : un prix d'entrée");
eq(providerFrom("sitter", { dailyRate: 28, visitRate: 12 }).unitKey, "unit_day", "les autres : inchangés"); eq(rateSourceOf({ role: "sitter", rates: [{ unit: "visit", amount: 12, currency: "EUR", durationMinutes: 60 }] }), { currency: "EUR", visitRate: 12, visitDurationMinutes: 60 }, "page publique");
for (const l of LANGS) { const d = JSON.parse(readFileSync(join(SITE, `src/lib/i18n/generated/${l}.json`), "utf8")); ok(d.prov_rate_visit_30 && d.prov_rate_visit_60 && d.unit_visit && (l === "fr" || l === "it" || d.prov_rate_visit_30 !== "Visite 30 min"), `${l} : visite`); }
ok(exactTimes667(11, 16.8, 184.8) && exactTimes667(2, 33.6, 67.2), "11 jours × 16,80 € = 184,80 €"); for (const [q, r, t] of [[9, 33.6, 271.2], [34, 33.6, 761.6], [3, 9.78, 29.33], [0, 5, 0], [null, 5, 5], [2, null, 5]]) ok(!exactTimes667(q, r, t), `${q} × ${r} ≠ ${t} : le total seul`);
ok(!/"≈ "/.test(readFileSync(join(SITE, "src/components/OwnerCandidatesPay3110.tsx"), "utf8")), "plus de « environ » devant un détail"); ok(/provider\.visitRate\]/.test(page), "visitRate compte comme un tarif");
console.log(`test-animaux667 : ${n} contrôles, 0 échec (vrai calcul du serveur, 9 langues).`);
