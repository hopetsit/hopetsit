// 667 (LEO, 17/12/2026) — nouveaux codes du serveur de paiement, dates d'un candidat déjà choisi, avis vérifié.
// Les codes et les états sont lus dans le VRAI serveur (backend/src) quand il est là : un code ajouté sans phrase = échec.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { lib, LANGS, REPO, SITE } from "./hooks667.mjs";
const P = await lib("payState667.ts"), { PAY667, pay667 } = await lib("i18n/pay667.ts"), { ApiError } = await lib("api.ts"), Z = await lib("pay0412.ts");
let n = 0; const eq = (a, b, m) => { assert.deepEqual(a, b, m); n += 1; };
const err = (code, status = 409, extra = {}) => new ApiError("Payment is being processed.", status, { code, error: "x", ...extra });

// ── chaque code a sa conduite ──
for (const [c, want] of [["PAYMENT_ALREADY_SUCCEEDED", "already"], ["PAYMENT_PROCESSING", "processing"], ["PAYMENT_IN_PROGRESS", "processing"], ["PAYMENT_STATUS_UNKNOWN", "unknown"], ["ACTION_BUSY", "busy"], ["CURRENCY_MISMATCH", "other"], ["", "other"]]) eq(P.payRefusal667(err(c)), want, c);
eq(P.payIntentOf667(err("PAYMENT_PROCESSING", 409, { paymentIntentId: "int_1" })), "int_1", "intention rendue avec le refus");
eq(P.payRefusal667(new Error("x")), "other", "une autre erreur suit le parcours d'avant");
// Le défaut corrigé : un paiement encore à la banque s'affichait « déjà payée ».
for (const l of LANGS) {
  const already = Z.payIntentErrorText0412(l, err("ALREADY_PAID"));
  for (const c of ["PAYMENT_PROCESSING", "PAYMENT_STATUS_UNKNOWN", "ACTION_BUSY"]) assert.notEqual(Z.payIntentErrorText0412(l, err(c)), already, `${l} ${c}`), n += 1;
  const server = new ApiError("Deine Währung passt nicht.", 409, { code: "CURRENCY_MISMATCH" });
  eq(Z.payIntentErrorText0412(l, server), "Deine Währung passt nicht.", "devises : la phrase du serveur, déjà traduite");
}
// ── lecture de l'état ──
const S = (o) => P.readPayStatus667({ status: "agreed", ...o });
eq(S({ paid: true }), "paid", "payée"); eq(S({ settling: true, paymentIntentStatus: "SUCCEEDED" }), "settling", "argent pris, réservation pas encore marquée");
for (const st of ["PENDING", "PENDING_REVIEW", "REQUIRES_CAPTURE"]) eq(S({ paymentIntentId: "i", paymentIntentStatus: st }), "processing", `${st} : on attend`);
for (const st of ["REQUIRES_PAYMENT_METHOD", "REQUIRES_CUSTOMER_ACTION", "CANCELLED", "EXPIRED"]) eq(S({ paymentIntentId: "i", paymentIntentStatus: st }), "retry", `${st} : rien de débité, on peut réessayer`);
eq(S({ paymentIntentId: "i", paymentIntentStatus: null }), "unknown", "intention illisible : jamais « réessayer »"); eq(S({}), "retry", "aucune intention : rien n'est en cours");
eq(S({ status: "cancelled", paymentIntentStatus: "CANCELLED" }), "gone", "réservation annulée : plus payable"); eq(P.readPayStatus667(null), "retry", "réponse vide");
eq(S({ paymentIntentId: "i", paymentIntentStatus: "NOUVEL_ETAT" }), "unknown", "état inconnu : on n'invente rien");
// Mêmes familles d'états que le serveur.
const srv = join(REPO, "backend/src/utils/intentState667.js");
if (existsSync(srv)) {
  const m = createRequire(import.meta.url)(srv);
  for (const st of ["SUCCEEDED", "PENDING", "PENDING_REVIEW", "PROCESSING", "REQUIRES_CAPTURE", "REQUIRES_PAYMENT_METHOD", "REQUIRES_CONFIRMATION", "REQUIRES_CUSTOMER_ACTION", "CANCELLED", "CANCELED", "EXPIRED", "FAILED"]) {
    const k = m.stateOf({ status: st }); if (k === "paid") continue;
    eq(S({ paymentIntentId: "i", paymentIntentStatus: st }), k === "processing" ? "processing" : "retry", `même lecture que le serveur : ${st}`);
  }
  for (const [st, want] of [["paid", "already"], ["processing", "processing"], ["unknown", "unknown"]]) { const r = m.refusal(st, "int_9"); eq(P.payRefusal667(new ApiError(r.body.error, r.status, r.body)), want, `refus réel du serveur : ${st}`); eq(P.payIntentOf667(new ApiError("", r.status, r.body)), "int_9", st); }
}
// ── double appui : on attend, trois essais au plus, jamais d'erreur rouge tant que c'est « en cours » ──
P.busyWait667.ms = 1;
let calls = 0; eq(await P.whileBusy667(async () => { calls += 1; if (calls < 3) throw err("ACTION_BUSY"); return "ok"; }), "ok", "le 2e appui reçoit le résultat du 1er"); eq(calls, 3, "deux essais de plus");
calls = 0; await assert.rejects(P.whileBusy667(async () => { calls += 1; throw err("PAYMENT_PROCESSING"); })); eq(calls, 1, "un autre refus ne relance RIEN (pas de deuxième débit)");
// ── changement de dates ──
eq(P.readDatesResult667({ post: {} }), { chosen: null, deals: 0, rule: "" }, "ancien serveur : rien à dire");
eq(P.readDatesResult667({ chosenRepriced667: { applicationId: "a", bookingId: "b", before: 24, after: 360, released: false, updated: true }, negotiationsCancelled667: 2 }), { chosen: { applicationId: "a", bookingId: "b", before: 24, after: 360, released: false, updated: true }, deals: 2, rule: "" }, "candidat choisi recalculé");
// ── 9 langues, mêmes mots, mêmes variables ──
const keys = Object.keys(PAY667.fr); eq(Object.keys(PAY667).sort(), [...LANGS].sort(), "9 langues");
const vars = (s) => (s.match(/\{\w+\}/g) || []).sort().join();
for (const l of LANGS) for (const k of keys) { assert.ok(PAY667[l][k]?.trim(), `${l}.${k}`); eq(vars(PAY667[l][k]), vars(PAY667.fr[k]), `${l}.${k} : mêmes variables`); if (l !== "fr" && PAY667.fr[k].length > 14) assert.notEqual(PAY667[l][k], PAY667.fr[k], `${l}.${k} resté en français`); }
for (const k of keys) assert.ok(!/\b(vous|votre|vos)\b/i.test(PAY667.fr[k]), `tutoiement : ${k}`), n += 1;
eq(pay667("en", "chosen_moved", { name: "Alex", before: "$24.00", after: "$360.00" }), "Alex, the one you chose: $24.00 → $360.00.", "ancien et nouveau total");
// ── branchements : chaque endroit qui prépare un paiement traite les nouveaux refus ──
for (const f of ["app/(site)/bookings/page.tsx", "app/(site)/pay/page.tsx", "app/(site)/pay/done/page.tsx", "components/PostCandidates1610.tsx", "components/OwnerCandidatesPay3110.tsx"]) {
  const s = readFileSync(join(SITE, "src", f), "utf8"); assert.ok(/createBookingPaymentIntent\(/.test(s) && /payRefusal667\(e\)/.test(s), `${f} : refus non traités`); n += 1;
}
assert.ok(/rv\.verifiedBooking === true/.test(readFileSync(join(SITE, "src/app/(site)/p/[type]/[id]/page.tsx"), "utf8")), "« Avis vérifié » seulement si le serveur le dit"); n += 1;
console.log(`test-pay667 : ${n} contrôles, 0 échec.`);
