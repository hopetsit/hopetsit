// 663 (LEO, 12/12/2026 — G7 du contrôle de ZOE, décision de BOB d'après le cahier de Daniel) — « Proposer un autre
// prix » : MÊME BASE QU'À LA PUBLICATION. On tape le prix pour le prestataire ; le site envoie le TOTAL.
//   node scripts/test-prix663g7.mjs
// Charge les VRAIS fichiers du site (src/lib/offerErr0512.ts, providerOffer0512.ts, i18n/app663.ts) ET les VRAIES
// fonctions du serveur (backend/src/services/priceOffer2211.js : negotiatedPricing, split663, minAmountFor,
// maxAmountFor, ownerView — fonctions pures, aucune base de données, aucun réseau). Le serveur n'est pas modifié :
// on prouve que le total envoyé par le site est redécoupé par le serveur en EXACTEMENT ce que le site a affiché.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
const O = await import(join(here, "..", "src", "lib", "offerErr0512.ts"));
const P = await import(join(here, "..", "src", "lib", "providerOffer0512.ts"));
const { APP_663 } = await import(join(here, "..", "src", "lib", "i18n", "app663.ts"));
process.env.OWNER_PRICE_661 = "on"; // hausse permise (réglage du serveur depuis le build 661)
const srv = require(join(here, "..", "..", "backend", "src", "services", "priceOffer2211.js"));

let n = 0;
const eq = (a, b, m) => { assert.deepEqual(a, b, m); n++; };
const ok = (c, m) => { assert.ok(c, m); n++; };
const cents = (v) => Math.round(v * 100);
const LANGS = ["fr", "en", "es", "de", "it", "pt", "ko", "ja", "pl"];
const pricingOf = (base, rate, currency) => {
  const total = O.offerTotalFromBase663(base, rate, currency);
  return { basePrice: base, totalPrice: total, commission: O.round663(total - base, currency), netPayout: base, commissionRate: rate, currency };
};
/** Vue 663 RÉELLE du serveur pour une candidature en attente à ce prix. */
const viewOf = (pricing, offers = []) => srv.ownerView({ status: "pending", pricing, priceOffer2211: { offers } }, Date.now(), { booking: null, blocker: null, endAt: new Date(Date.now() + 86400000) });

// ── 1. Le cas du cahier de Daniel : publié à 6 € (le propriétaire paie 7,20 €), « 6 € → 8 € » ──
{
  const pricing = pricingOf(6, 0.2, "EUR");
  eq(pricing.totalPrice, 7.2, "publié à 6 € → le propriétaire paie 7,20 €");
  const view = viewOf(pricing);
  ok(view.v663 === true && view.canOffer === true, "le serveur parle le contrat 663 et permet de proposer");
  eq([view.rate, view.currentBase, view.currentFee, view.currentTotal, view.minAmount, view.maxAmount], [0.2, 6, 1.2, 7.2, 2.88, 21.6], "vue du serveur : taux, prestation, frais, total, bornes (des totaux)");
  ok(O.offerInBase663(view, undefined), "le champ demande le prix pour le prestataire");
  const rate = O.offerRate663(view, pricing);
  const typed = O.parseOffer663("8", "EUR");
  eq(typed, 8, "taper 8");
  eq(O.offerSplitFromBase663(typed, rate, "EUR"), { base: 8, fee: 1.6, total: 9.6 }, "affiché avant l'envoi : prestation 8,00 € · frais 1,60 € · total 9,60 €");
  const sent = O.offerTotalFromBase663(typed, rate, "EUR");
  eq(sent, 9.6, "envoyé au serveur : le TOTAL, 9,60");
  const stored = srv.negotiatedPricing(pricing, sent);
  eq([stored.basePrice, stored.commission, stored.totalPrice, stored.netPayout], [8, 1.6, 9.6, 8], "le serveur redécoupe 9,60 en 8,00 + 1,60 : le promeneur reçoit 8,00 €");
  // Avant la correction : 8 était pris pour le TOTAL → 6,67 € au promeneur.
  eq(srv.negotiatedPricing(pricing, 8).netPayout, 6.67, "(avant : « 8 » envoyé comme total = 6,67 € au promeneur)");
  // Bornes dites dans la base tapée.
  eq(O.offerBoundsBase663(view, 7.2, pricing, "EUR"), { raise: true, min: 2.4, max: 18, current: 6 }, "bornes affichées : entre 2,40 € et 18,00 € (totaux 2,88 € et 21,60 €), prix actuel 6,00 €");
  // Contrôle local : sur le TOTAL, avec les bornes du serveur.
  const b = O.offerBounds661(view, 7.2);
  eq(O.offerLocalCheck661(O.offerTotalFromBase663(6, rate, "EUR"), b), "OFFER_SAME", "retaper 6 = déjà le prix actuel");
  eq(O.offerLocalCheck661(O.offerTotalFromBase663(2.39, rate, "EUR"), b), "OFFER_TOO_LOW", "2,39 : trop bas");
  eq(O.offerLocalCheck661(O.offerTotalFromBase663(2.4, rate, "EUR"), b), "", "2,40 : accepté (borne basse)");
  eq(O.offerLocalCheck661(O.offerTotalFromBase663(18, rate, "EUR"), b), "", "18,00 : accepté (plafond)");
  eq(O.offerLocalCheck661(O.offerTotalFromBase663(18.01, rate, "EUR"), b), "OFFER_TOO_HIGH", "18,01 : trop haut");
  // Proposition envoyée : la vue du serveur porte la prestation (offerBase) → « 8,00 € (9,60 € frais compris) ».
  const after = viewOf(pricing, [{ status: "pending", amount: sent, currency: "EUR", expiresAt: new Date(Date.now() + 86400000) }]);
  eq([after.status, after.amount, after.offerBase, after.offerFee], ["pending", 9.6, 8, 1.6], "vue du serveur après l'envoi");
  eq(O.offerBaseOf663(after, pricing, "EUR"), { base: 8, fee: 1.6, total: 9.6 }, "proposition dite dans la base tapée, total à côté");
}

// ── 2. Les saisies demandées par BOB : 7,77 · 6,5 · « 9,60 » avec une virgule ──
{
  const pricing = pricingOf(6, 0.2, "EUR");
  const cases = [["7,77", 7.77, 1.55, 9.32], ["7.77", 7.77, 1.55, 9.32], ["6,5", 6.5, 1.3, 7.8], ["6.50", 6.5, 1.3, 7.8], ["9,60", 9.6, 1.92, 11.52], ["9.60 €", 9.6, 1.92, 11.52], [" 12 ", 12, 2.4, 14.4], ["0,05", 0.05, 0.01, 0.06], ["10,555", 10.56, 2.11, 12.67]];
  for (const [text, base, fee, total] of cases) {
    const typed = O.parseOffer663(text, "EUR");
    eq(O.offerSplitFromBase663(typed, 0.2, "EUR"), { base, fee, total }, `« ${text} » → ${base} + ${fee} = ${total}`);
    const stored = srv.negotiatedPricing(pricing, total);
    eq([stored.basePrice, stored.commission, stored.totalPrice], [base, fee, total], `« ${text} » : le serveur enregistre la même chose`);
  }
  eq([O.parseOffer663("", "EUR"), O.parseOffer663("abc", "EUR"), O.parseOffer663("0", "EUR"), O.parseOffer663("0,00", "EUR"), O.parseOffer663(null, "EUR"), O.parseOffer663("1.234,50", "EUR")], [null, null, null, null, null, null], "vide, lettres, zéro, « 1.234,50 » : rien ne part");
  eq(O.parseOffer663("1 200", "EUR"), 1200, "« 1 200 » (espace des milliers)");
  eq(O.parseOffer663("1\u00a0200", "EUR"), 1200, "espace insécable");
  eq(O.parseOffer663("1\u202f200,5", "EUR"), 1200.5, "espace fine insécable");
}

// ── 3. Aller-retour des arrondis, CHAQUE centime, contre le vrai découpage du serveur ──
for (const rate of [0.2, 0.15, 0.1, 0.25, 0]) {
  const pricing = { basePrice: 10, totalPrice: O.round663(10 * (1 + rate), "EUR"), commissionRate: rate, currency: "EUR" };
  let bad = 0, count = 0;
  const check = (c) => {
    const base = c / 100;
    const s = O.offerSplitFromBase663(base, rate, "EUR");
    const st = srv.negotiatedPricing(pricing, s.total);
    const sp = srv.split663(s.total, rate, "EUR");
    count++;
    if (cents(st.basePrice) !== c || cents(s.base) !== c || cents(st.commission) !== cents(s.fee) || cents(st.totalPrice) !== cents(s.total) || cents(s.base) + cents(s.fee) !== cents(s.total) || cents(sp.base) !== c || cents(sp.fee) !== cents(s.fee)) bad++;
  };
  for (let c = 1; c <= 60000; c++) check(c); // 0,01 € → 600,00 €, chaque centime
  for (let c = 60001; c <= 3000000; c += 97) check(c); // jusqu'à 30 000 €
  eq(bad, 0, `taux ${rate} : ${count} prix de prestation, le serveur retrouve toujours le prix tapé`);
}

// ── 4. Devises sans centimes : won et yen, tout à l'unité ──
for (const cur of ["KRW", "JPY"]) {
  const pricing = pricingOf(6000, 0.2, cur);
  eq(pricing.totalPrice, 7200, `${cur} : 6 000 publié → 7 200 payés`);
  const view = viewOf(pricing);
  eq([view.rate, view.currentBase, view.currentTotal, view.minAmount, view.maxAmount], [0.2, 6000, 7200, 2880, 21600], `${cur} : vue du serveur`);
  eq(O.offerBoundsBase663(view, 7200, pricing, cur), { raise: true, min: 2400, max: 18000, current: 6000 }, `${cur} : bornes en prix de prestation`);
  eq(O.offerSplitFromBase663(O.parseOffer663("8000", cur), 0.2, cur), { base: 8000, fee: 1600, total: 9600 }, `${cur} : 8 000 → 9 600`);
  eq(O.offerSplitFromBase663(O.parseOffer663("7777", cur), 0.2, cur), { base: 7777, fee: 1555, total: 9332 }, `${cur} : 7 777 → 9 332 (jamais de centimes)`);
  eq(O.parseOffer663("8,000", cur), 8000, `${cur} : « 8,000 » = 8 000 (séparateur de milliers, pas des décimales)`);
  eq(O.parseOffer663("12.000", cur), 12000, `${cur} : « 12.000 » = 12 000`);
  eq(O.parseOffer663("1,200,000", cur), 1200000, `${cur} : « 1,200,000 »`);
  eq(O.parseOffer663("8000.4", cur), 8000, `${cur} : décimales arrondies à l'unité`);
  eq(O.parseOffer663("8 000", cur), 8000, `${cur} : « 8 000 »`);
  for (const rate of [0.2, 0.15]) {
    const pr = { basePrice: 10000, totalPrice: Math.round(10000 * (1 + rate)), commissionRate: rate, currency: cur };
    let bad = 0, count = 0;
    for (let b = 1; b <= 400000; b += b < 30000 ? 1 : 37) {
      const s = O.offerSplitFromBase663(b, rate, cur);
      const st = srv.negotiatedPricing(pr, s.total);
      count++;
      if (st.basePrice !== b || st.commission !== s.fee || st.totalPrice !== s.total || !Number.isInteger(s.total) || !Number.isInteger(s.fee) || s.base + s.fee !== s.total) bad++;
    }
    eq(bad, 0, `${cur}, taux ${rate} : ${count} montants entiers, le serveur retrouve le prix tapé`);
  }
}

// ── 5. Bornes converties : exactes, pour de vraies vues du serveur ──
for (const cur of ["EUR", "USD", "KRW"]) for (const rate of [0.2, 0.15]) for (const baseNow of cur === "KRW" ? [5000, 12345, 30000, 80000] : [0.5, 5, 6, 10, 12.34, 33.33, 120, 999.99, 4321.09]) {
  const pricing = pricingOf(baseNow, rate, cur);
  const view = viewOf(pricing);
  const step = cur === "KRW" ? 1 : 0.01;
  const b = O.offerBoundsBase663(view, pricing.totalPrice, pricing, cur);
  const tot = (x) => O.offerTotalFromBase663(x, rate, cur);
  const tag = `${cur} ${baseNow} à ${rate}`;
  ok(b.raise === true && b.min > 0 && b.max >= b.min, `${tag} : bornes lisibles`);
  ok(cents(tot(b.min)) >= cents(view.minAmount), `${tag} : la borne basse affichée est acceptée par le serveur`);
  ok(b.min - step <= 0 || cents(tot(O.round663(b.min - step, cur))) < cents(view.minAmount), `${tag} : un cran sous la borne basse serait refusé`);
  ok(cents(tot(b.max)) <= cents(view.maxAmount), `${tag} : le plafond affiché est accepté par le serveur`);
  ok(cents(tot(O.round663(b.max + step, cur))) > cents(view.maxAmount), `${tag} : un cran au-dessus du plafond serait refusé`);
  eq(b.current, baseNow, `${tag} : prix actuel = la prestation actuelle`);
  eq(O.offerLocalCheck661(tot(b.min), O.offerBounds661(view, pricing.totalPrice)), "", `${tag} : borne basse → part`);
  eq(O.offerLocalCheck661(tot(b.max), O.offerBounds661(view, pricing.totalPrice)), "", `${tag} : plafond → part`);
  eq(O.baseAtMost663(view.maxAmount, rate, cur), b.max, `${tag} : plafond renvoyé par un refus du serveur → même prix de prestation`);
}

// ── 5 bis. Limite du SERVEUR constatée (non modifiée ici, signalée à BOB) : le plafond d'une proposition est borné
// à 100 000 dans TOUTES les devises (postBudget587.BUDGET_MAX). En wons (100 000 ₩ ≈ 68 €), une garde à 1 200 000 ₩
// a donc un plafond (100 000) plus bas que sa borne basse (480 000) : aucune proposition ne peut partir.
{
  const pricing = pricingOf(1000000, 0.2, "KRW");
  const view = viewOf(pricing);
  eq([view.currentTotal, view.minAmount, view.maxAmount], [1200000, 480000, 100000], "won : plafond du serveur (100 000) sous la borne basse (480 000)");
  const b = O.offerBoundsBase663(view, 1200000, pricing, "KRW");
  ok(b.max < b.min, "won, gros montant : bornes du serveur inversées (le site les affiche telles quelles)");
}

// ── 6. Hausse fermée côté serveur (OWNER_PRICE_661=off) : baisse seule, « moins de » la prestation actuelle ──
{
  process.env.OWNER_PRICE_661 = "off";
  const pricing = pricingOf(10, 0.2, "EUR");
  const view = viewOf(pricing);
  eq([view.canRaise, view.maxAmount, view.minAmount, view.currentTotal], [false, null, 4.8, 12], "vue du serveur, hausse fermée");
  const b = O.offerBoundsBase663(view, 12, pricing, "EUR");
  eq(b, { raise: false, min: 4, max: 10, current: 10 }, "bornes : entre 4,00 € et moins de 10,00 €");
  const t = O.offerBounds661(view, 12);
  eq(O.offerLocalCheck661(O.offerTotalFromBase663(10, 0.2, "EUR"), t), "OFFER_NOT_LOWER", "10 : pas plus bas");
  eq(O.offerLocalCheck661(O.offerTotalFromBase663(9.99, 0.2, "EUR"), t), "", "9,99 : part");
  eq(O.offerLocalCheck661(O.offerTotalFromBase663(3.99, 0.2, "EUR"), t), "OFFER_TOO_LOW", "3,99 : trop bas");
  process.env.OWNER_PRICE_661 = "on";
}

// ── 7. Serveur d'avant le 663 (vue sans `v663`) ou interrupteur : le total, comme avant ──
{
  const old = srv.ownerView({ status: "pending", pricing: pricingOf(10, 0.2, "EUR"), priceOffer2211: { offers: [] } });
  ok(old.v663 === undefined, "vue d'avant : pas de marqueur 663");
  ok(!O.offerInBase663(old, undefined), "serveur d'avant → saisie du total");
  ok(!O.offerInBase663(null, undefined) && !O.offerInBase663(undefined, undefined), "pas de vue → saisie du total");
  ok(!O.offerInBase663({ v663: true }, "total") && !O.offerInBase663({ v663: true }, " TOTAL "), "NEXT_PUBLIC_OFFER_BASE_663=total → saisie du total");
  ok(O.offerInBase663({ v663: true }, "") && O.offerInBase663({ v663: true }, "prestation"), "sinon : prix pour le prestataire");
  eq(O.offerRate663(null, { basePrice: 100, totalPrice: 115 }).toFixed(4), "0.1500", "taux lu sur le prix actuel (prestataire Top : 15 %)");
  eq(O.offerRate663({ rate: 0.15 }, { basePrice: 100, totalPrice: 120 }), 0.15, "le taux du serveur passe avant");
  eq(O.offerRate663({ rate: 7 }, null), 0.2, "taux absurde → 20 %");
  eq(O.offerRate663(null, { platformFeePercentage: 15 }), 0.15, "pourcentage de la plateforme");
  eq(O.offerSplit663(8, 0.2, "EUR"), { base: 6.67, fee: 1.33, total: 8 }, "total 8 → 6,67 + 1,33 (lecture d'un total, inchangée)");
  eq([O.offerSplit663(0, 0.2, "EUR"), O.offerSplit663(null, 0.2, "EUR"), O.offerTotalFromBase663(0, 0.2, "EUR"), O.offerTotalFromBase663(NaN, 0.2, "EUR"), O.offerBaseOf663({ v663: true, amount: null }, null, "EUR")], [null, null, null, null, null], "sans montant : rien");
}

// ── 8. Les mots (ceux de l'app, 9 langues) ──
{
  const fr = APP_663.fr;
  eq(fr.prix663_base_label, "Prix pour {name}", "libellé du champ");
  eq(fr.prix663_base_hint, "Le prix pour {name}, entre {min} et {max}. Les frais de service s'ajoutent : tu vois le total avant d'envoyer.", "aide du champ");
  eq(fr.prix663_base_hint_lower, "Le prix pour {name}, entre {min} et moins de {max}. Les frais de service s'ajoutent : tu vois le total avant d'envoyer.", "aide, baisse seule");
  eq(fr.prix663_price_both, "{price} ({total} frais compris)", "proposition envoyée : la base, puis le total");
  eq([fr.prix663_row_base, fr.prix663_row_base_hint, fr.prix663_row_fee, fr.prix663_row_total], ["Prix de la prestation", "Ce que {name} reçoit", "Frais de service", "Total que tu paies"], "les trois lignes avant l'envoi");
  eq([fr.ux655_offer_title_net, fr.ux655_offer_instead], ["{name} te propose {amount}", "Au lieu de {current}."], "côté prestataire : d'abord ce qu'il reçoit");
  const vars = { prix663_base_label: ["name"], prix663_base_hint: ["name", "min", "max"], prix663_base_hint_lower: ["name", "min", "max"], prix663_price_both: ["price", "total"], prix663_row_base_hint: ["name"], ux655_offer_title_net: ["name", "amount"], ux655_offer_instead: ["current"] };
  for (const l of LANGS) for (const [k, vs] of Object.entries(vars)) {
    const v = APP_663[l][k];
    ok(typeof v === "string" && v.trim().length > 0, `${l}.${k} présent`);
    for (const x of vs) ok(v.includes(`{${x}}`), `${l}.${k} garde {${x}}`);
  }
}

// ── 9. Côté prestataire : d'abord ce qu'IL reçoit, puis son prix actuel ──
{
  const now = Date.parse("2026-12-12T20:00:00Z");
  const app = (pricing, amount) => ({ status: "pending", pricing, priceOffer2211: { offers: [{ status: "pending", amount, currency: "EUR", expiresAt: "2026-12-13T20:00:00Z" }] } });
  eq(P.pendingOffer0512(app(pricingOf(6, 0.2, "EUR"), 9.6), now), { amount: 9.6, currency: "EUR", expiresAt: "2026-12-13T20:00:00.000Z", net: 8, currentNet: 6 }, "proposition à 9,60 € au total : Paul reçoit 8,00 € au lieu de 6,00 €");
  eq(P.pendingOffer0512(app({ totalPrice: 7.2, commissionRate: 0.2, currency: "EUR" }, 9.6), now).currentNet, 6, "net actuel absent → même formule sur le total actuel");
  eq(P.pendingOffer0512(app({ commissionRate: 0.2, currency: "EUR" }, 9.6), now).currentNet, null, "prix actuel inconnu → pas de « au lieu de »");
  eq(P.pendingOffer0512(app(pricingOf(100, 0.15, "EUR"), 138), now).net, 120, "prestataire Top (15 %) : 138 € au total = 120 € pour lui");
}

console.log(`test-prix663g7 : ${n} contrôles, 0 échec.`);
setTimeout(() => process.exit(0), 50); // le module du serveur peut laisser une minuterie ouverte
