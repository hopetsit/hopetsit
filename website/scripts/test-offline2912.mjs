// 29/12/2026 — choix d'un candidat refusé parce que la demande n'est plus en ligne (serveur : 409, code REQUEST_OFFLINE,
// phrase déjà dans la langue du compte). Les deux écrans du site montrent cette phrase ; avant, tout 409 sans code connu
// donnait « Cette candidature a déjà été traitée. », ce qui était faux.
//   node scripts/test-offline2912.mjs
// Exécute les deux VRAIS blocs du site (tranches exactes des deux composants) et la vraie lecture du code d'erreur
// (lib/api.ts) ; seules les fonctions qui les entourent sont des doublures.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const here = path.dirname(fileURLToPath(import.meta.url));
const read = (rel) => fs.readFileSync(path.join(here, "..", rel), "utf8");
const run = async (src) => {
  const js = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText;
  return import("data:text/javascript;base64," + Buffer.from(js).toString("base64"));
};
const slice = (src, from, to) => { const a = src.indexOf(from); const b = src.indexOf(to, a + 1); assert.ok(a >= 0 && b > a, `tranche introuvable : ${from}`); return src.slice(a, b); };
let n = 0;
const ok = (name, fn) => { fn(); n++; console.log("OK    " + name); };

const api = read("src/lib/api.ts");
const STUBS = `
class ApiError extends Error { status: number; details?: unknown; constructor(message: string, status: number, details?: unknown) { super(message); this.name = "ApiError"; this.status = status; this.details = details; } }
${slice(api, "export function apiErrorCode", "// ─── Paiement d'une réservation depuis le SITE").replace("export function", "function")}
type ApplicationItem = any;
const lang = "fr";
const t = (k: string) => "t:" + k;
const p0412 = (_l: string, k: string) => "p0412:" + k;
const c3110 = (_l: string, k: string) => "c3110:" + k;
const d620 = (_l: string, k: string) => "d620:" + k;
const pay667 = (_l: string, k: string) => "pay667:" + k;
const units667 = (s: string, _l?: string) => s;
const tooFarOwner663 = (_l: string, _d: unknown, s: string) => s;
const applyMaxKm663 = (v: unknown) => v;
const pickCurrency667 = (a: unknown, b: unknown) => a || b;
const fill = (s: string, _v?: unknown) => s;
const payRefusal667 = (_e: unknown) => "other";
const payIntentErrorText0412 = () => "pay";
const isBookingReleased0412 = (_e: unknown) => false;
const isNetworkError0412 = (e: unknown) => !(e instanceof ApiError) && e instanceof Error && /network/i.test(e.message);
const setEditingDates = (_v: boolean) => {};
const router = { replace: (_u: string) => { (globalThis as any).__left = true; } };
const window = { location: { pathname: "/posts", search: "" } };
export const mk = (message: string, status: number, details?: unknown) => new ApiError(message, status, details);
`;

// 1) Écran « mes candidats » avec paiement (OwnerCandidatesPay3110) : la fonction entière, telle quelle.
const owner = await run(STUBS + "export " + slice(read("src/components/OwnerCandidatesPay3110.tsx"), "function acceptErrorMsg(", "  /** 22/11 (lot B)"));
// 2) Liste des candidats d'une demande (PostCandidates1610) : le bloc du « catch », de la lecture du code à la phrase.
const postSrc = read("src/components/PostCandidates1610.tsx");
assert.equal(postSrc.split("const code = apiErrorCode(e);").length - 1, 1, "PostCandidates1610 : un seul bloc de refus attendu");
const post = await run(STUBS + `export function candMsg(e: unknown, a: ApplicationItem = {}): string | undefined {\n${slice(postSrc, "const code = apiErrorCode(e);", "trackSiteEvent(\"cta_click\", { label: `cand_erreur_")}\n return msg; }`);

const SERVER_FR = "Cette demande n'est plus en ligne. Tu ne peux pas choisir de candidat pour l'instant.";
const offline = (msg) => owner.mk(msg, 409, { code: "REQUEST_OFFLINE", postId: null });
const offlineP = (msg) => post.mk(msg, 409, { code: "REQUEST_OFFLINE", postId: null });

ok("mes candidats : REQUEST_OFFLINE → la phrase du serveur, mot pour mot", () => {
  assert.equal(owner.acceptErrorMsg(offline(SERVER_FR), "EUR"), SERVER_FR);
});
ok("mes candidats : REQUEST_OFFLINE sans phrase du serveur → phrase d'échec générique, jamais « déjà traitée »", () => {
  assert.equal(owner.acceptErrorMsg(offline("Request failed (409)"), "EUR"), "c3110:error");
  assert.equal(owner.acceptErrorMsg(offline(""), "EUR"), "c3110:error");
});
ok("mes candidats : les autres refus n'ont pas bougé (409 sans code, déjà payé, tarif à venir, réseau, 500)", () => {
  assert.equal(owner.acceptErrorMsg(owner.mk("Application already accepted", 409, {}), "EUR"), "t:c1610_already");
  assert.equal(owner.acceptErrorMsg(owner.mk("x", 409, { code: "ALREADY_PAID" }), "EUR"), "p0412:err_already_paid");
  assert.equal(owner.acceptErrorMsg(owner.mk("Tarif à venir", 409, { code: "RATE_PENDING" }), "EUR"), "Tarif à venir");
  assert.equal(owner.acceptErrorMsg(new Error("Network error"), "EUR"), "p0412:err_network");
  assert.equal(owner.acceptErrorMsg(owner.mk("Internal error", 500, {}), "EUR"), "c3110:error");
});
ok("candidats d'une demande : REQUEST_OFFLINE → la phrase du serveur, mot pour mot", () => {
  assert.equal(post.candMsg(offlineP(SERVER_FR)), SERVER_FR);
});
ok("candidats d'une demande : REQUEST_OFFLINE sans phrase du serveur → phrase d'échec générique, jamais « déjà traitée »", () => {
  assert.equal(post.candMsg(offlineP("Request failed (409)")), "t:c1610_error");
  assert.equal(post.candMsg(offlineP("")), "t:c1610_error");
});
ok("candidats d'une demande : les autres refus n'ont pas bougé (409 sans code, déjà payé, tarif à venir, réseau, 500, session perdue)", () => {
  assert.equal(post.candMsg(post.mk("Application already accepted", 409, {})), "t:c1610_already");
  assert.equal(post.candMsg(post.mk("x", 409, { code: "ALREADY_PAID" })), "p0412:err_already_paid");
  assert.equal(post.candMsg(post.mk("Tarif à venir", 409, { code: "RATE_PENDING" })), "Tarif à venir");
  assert.equal(post.candMsg(new Error("Network error")), "p0412:err_network");
  assert.equal(post.candMsg(post.mk("Internal error", 500, {})), "t:c1610_error");
  globalThis.__left = false;
  assert.equal(post.candMsg(post.mk("Unauthorized", 401, {})), undefined);
  assert.equal(globalThis.__left, true);
});

console.log(`${n}/${n} OK — test-offline2912`);
