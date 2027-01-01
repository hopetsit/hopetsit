// 01/01/2027 (LEO, build 676) — LES 5 POINTS DE DANIEL SUR LE SITE (« Oui, ajoute-les ») : photo et nom → fiche, « Tu cherches
// toujours ? », « Envoyer mon code », fiche d'un propriétaire, phrase quand l'accès a été coupé. Règles pures, textes de l'app et
// garde-fous de branchement.   node scripts/test-cinq676.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";
const here = path.dirname(fileURLToPath(import.meta.url));
const read = (rel) => fs.readFileSync(path.join(here, "..", rel), "utf8");
const load = async (rel) => import("data:text/javascript;base64," + Buffer.from(ts.transpileModule(read(rel), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText).toString("base64"));
const P = await load("src/lib/postState676.ts"), C = await load("src/lib/sendCode676.ts"), D = await load("src/lib/i18n/demande676.ts"), X = await load("src/lib/i18n/coupe676.ts"), S = await load("src/lib/session676.ts");
let n = 0; const ok = (name, fn) => { fn(); n++; console.log("OK    " + name); };
const now = new Date("2027-01-05T12:00:00Z"), post = (o) => P.postState676({ status: "open", endDate: "2027-01-12T00:00:00Z", ...o }, now);

ok("1 : la photo et le nom ouvrent la fiche, dans le chat et dans une réservation", () => {
  const src = read("src/components/PersonLink676.tsx"), chat = read("src/app/(site)/chat/page.tsx"), hub = read("src/components/Hub664.tsx");
  assert.match(src, /`\/p\/\$\{r\}\/\$\{i\}`/); assert.equal((chat.match(/<PersonLink676 /g) || []).length, 2); assert.equal((hub.match(/<PersonLink676 /g) || []).length, 1); assert.match(chat, /history\.replaceState\([^)]*`\/chat\?c=/);
});
ok("2 : la question, la pause, et rien quand il n'y a plus rien à demander", () => {
  const A = "2027-01-03T00:00:00Z"; assert.equal(post({ silentAsked2712At: A }), "asked"); assert.equal(post({ silentAsked2712At: A, silentMasked2712At: A }), "paused"); assert.equal(post({}), "");
  for (const o of [{ status: "closed" }, { hidden: true }, { reservedBy: { bookingId: "b" } }, { endDate: "2027-01-03T00:00:00Z" }, { endDate: undefined, startDate: "2027-01-01T00:00:00Z" }]) assert.equal(post({ silentAsked2712At: A, silentMasked2712At: A, ...o }), "", JSON.stringify(o));
  assert.equal(post({ silentAsked2712At: A, reservedBy: { bookingId: null } }), "asked"); assert.equal(post({ silentAsked2712At: A, endDate: undefined }), "asked", "dates à prévoir");
});
ok("2 : la phrase suit la réponse du serveur, comme dans l'app ; « Non » est toujours confirmé", () => {
  assert.equal(P.stillKey676(true, true, ""), "still676_yes_done"); assert.equal(P.stillKey676(false, true, ""), "still676_no_done"); assert.equal(P.stillKey676(false, false, "booked"), "still676_booked"); assert.equal(P.stillKey676(true, false, "closed"), "still676_gone");
  const c = read("src/components/PostState676.tsx"); assert.match(c, /<Confirm676 role="owner" title=\{q\("misc569_confirm_title"\)\}/, "jamais « Tu cherches toujours ? » au-dessus de « Oui, retire ma demande »");
  assert.match(read("src/components/SendCode676.tsx"), /title=\{q\("send672_confirm_title"\)\}/); assert.equal((c.match(/answer\("no"\)/g) || []).length, 1); assert.match(c, /<Confirm676[^>]*onYes=\{\(\) => void answer\("no"\)\}/);
});
const b = (o) => C.codeStep676({ status: "paid", paymentStatus: "paid", confirmationStatus: "pending", handoverCode: "4821", ...o });
ok("3 : jamais avant le paiement, jamais après le rendu ; à la remise puis au retour", () => {
  assert.equal(b({}), "pickup"); assert.equal(b({ confirmationStatus: "in_progress", handover: { pickupProviderAt: "x" } }), "return");
  for (const o of [{ paymentStatus: "pending" }, { paymentStatus: "failed" }, { paymentStatus: undefined }, { status: "cancelled" }, { status: "refunded" }, { handoverCode: null }, { handoverCode: "482" }, { confirmationStatus: "confirmed" }, { confirmationStatus: "disputed" }, { confirmationStatus: "awaiting_confirmation" }, { confirmationStatus: "in_progress", handover: { pickupProviderAt: "x", returnProviderAt: "y" } }]) assert.equal(b(o), "", JSON.stringify(o));
  assert.equal(C.codeStep676(null), "");
});
ok("3 : la carte du fil ; le code ne passe ni dans une adresse ni dans une mesure", () => {
  assert.equal(C.codeCard676({ type: "text" }), null); const c = C.codeCard676({ type: "handover_code", metadata: { code: "4821", step: "return", status: "used", petName: "Rex" } }); assert.equal(c.code, "4821"); assert.equal(c.step, "return"); assert.equal(c.status, "used"); assert.equal(C.codeCard676({ type: "handover_code" }).code, "");
  const chat = read("src/app/(site)/chat/page.tsx"), s = read("src/components/SendCode676.tsx"); assert.match(chat, /keepCode676\(bid, code\)/); assert.match(read("src/components/ServiceConfirmation.tsx"), /completeService\(booking\.id, takeCode676\(booking\.id\)\)/);
  const box = new Map(); globalThis.window = { sessionStorage: { getItem: (k) => box.get(k) ?? null, setItem: (k, v) => box.set(k, v), removeItem: (k) => box.delete(k) } }; C.keepCode676("b1", "4821"); C.keepCode676("b2", "12"); assert.equal(C.takeCode676("b2"), ""); assert.equal(C.takeCode676("b1"), "4821"); assert.equal(C.takeCode676("b1"), "", "lu une seule fois"); delete globalThis.window; assert.ok(!/href=\{[^}]*code[=}]/.test(chat)); assert.match(s, /trackSiteEvent\("cta_click", \{ label: "resa_envoyer_code_676" \}\)/);
});
ok("4 : fiche d'un propriétaire, le nom du serveur, la photo et la marque ; rien de privé", () => {
  const api = read("src/lib/api.ts"), i = api.indexOf("export async function getOwnerCard676"), f = api.slice(i, api.indexOf("\n}\n", i)); assert.match(f, /\/users\/owners\/\$\{encodeURIComponent\(id\)\}\/public/); assert.ok(!/email|mobile|phone|address|city|bio/.test(f)); assert.match(f, /identityVerified === true/);
});
ok("5 : la phrase seulement quand l'accès a été coupé, avec « mot de passe oublié »", () => {
  assert.equal(S.revokedHref676("/bookings", "?id=1"), "/login?redirect=%2Fbookings%3Fid%3D1&acces=coupe"); const l = read("src/app/(site)/login/page.tsx"); assert.match(l, /q\.get\("acces"\) === "coupe"/); assert.match(l, /\{cut && \(/);
  for (const [k, t] of Object.entries(X.COUPE676)) { assert.equal(t.body.split("{forgot}").length, 2, k); assert.ok(!/SESSION|401|token|jeton/i.test(t.title + t.body), k); }
});
ok("récapitulatif du formulaire de publication : l'année comme partout (règle commune), une seule fois", () => {
  const f = read("src/components/ParisHeroForm.tsx"); assert.match(f, /spanYears676\(yearOf\(startDate \|\| ""\), yearOf\(endDate \|\| startDate \|\| ""\), lang\)/); assert.ok(f.includes("`${fmtDay(startDate, yA)} → ${fmtDay(endDate, yB)}`"));
});
ok("textes : 9 langues, mêmes clés, mot pour mot ceux de l'app", () => {
  for (const M of [D.DEMANDE676, X.COUPE676]) { const k = Object.keys(M.fr); assert.equal(Object.keys(M).length, 9); for (const l of Object.keys(M)) { assert.deepEqual(Object.keys(M[l]), k, l); for (const v of Object.values(M[l])) assert.ok(v.trim() && !/wallet|séquestre/i.test(v), l); } }
  const dir = path.join(process.env.FRONT676 || path.join(here, "../../frontend"), "lib/localization/v565"); if (!fs.existsSync(dir)) return;
  const dart = ["vente676_i18n.dart", "pam672_i18n.dart", "secu676_i18n.dart", "misc569_i18n.dart"].map((f) => path.join(dir, f)).filter((f) => fs.existsSync(f)).map((f) => fs.readFileSync(f, "utf8")).join("\n").replace(/\\'/g, "'").replace(/\\"/g, '"');
  for (const M of [D.DEMANDE676, X.COUPE676]) for (const l of Object.keys(M)) for (const [k, v] of Object.entries(M[l])) assert.ok(dart.includes(v), `${l} ${k}`);
  // Le titre de la confirmation, langue par langue (« Confirmation » existe en fr et en en : la valeur seule ne suffirait pas).
  const f = path.join(dir, "misc569_i18n.dart"); if (fs.existsSync(f)) { const t = [...fs.readFileSync(f, "utf8").matchAll(/^\s*'(\w\w)':|'misc569_confirm_title':\s*'([^']+)'/gm)]; let l = "", vu = 0; for (const m of t) { if (m[1]) l = m[1]; else { assert.equal(D.DEMANDE676[l].misc569_confirm_title, m[2], l); vu++; } } assert.equal(vu, 9); }
});
console.log(`\n${n} contrôles, tous verts.`);
