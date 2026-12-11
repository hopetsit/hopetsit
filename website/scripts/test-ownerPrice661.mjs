// 661 (prompt de Daniel du 09/12/2026, §5) — « Prix de la prestation » côté site :
//   node scripts/test-ownerPrice661.mjs
// 1. Calcul identique à l'app (frontend/lib/utils/owner_price661.dart) : frais = prix × 20 %, total = prix + frais,
//    arrondi au centime, à l'unité pour KRW / JPY ; rien sans montant.
// 2. Champs envoyés à la publication : rien sans montant ; sinon budget + ownerPriceFixed: true.
// 3. Envoi réel des deux chemins de lib/api.ts (extraits tels quels) : JSON (/posts) et multipart avec photo
//    (/posts/with-media) portent `ownerPriceFixed` ; sans montant, le multipart ne l'envoie pas.
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";

const here = dirname(fileURLToPath(import.meta.url));
const { ownerPrice661, fixedPriceFields661, parseAmount661, round661, money661 } = await import(join(here, "..", "src", "lib", "ownerPrice661.ts"));
let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };
const eq = (a, b, m) => { assert.deepEqual(a, b, m); n++; };

// ── 1. calcul ──
eq(ownerPrice661(20, "EUR"), { price: 20, fee: 4, total: 24, currency: "EUR" }, "20 € → 4 € de frais, 24 € à payer");
eq(ownerPrice661(5, "EUR"), { price: 5, fee: 1, total: 6, currency: "EUR" }, "le cas de Daniel : 5 € → 6 € (jamais 18 €)");
eq(ownerPrice661(12.5, "eur"), { price: 12.5, fee: 2.5, total: 15, currency: "EUR" }, "devise en minuscules");
eq(ownerPrice661(9.99, "USD"), { price: 9.99, fee: 2, total: 11.99, currency: "USD" }, "arrondi au centime (1,998 → 2,00)");
eq(ownerPrice661(10.555, "EUR"), { price: 10.56, fee: 2.11, total: 12.67, currency: "EUR" }, "prix arrondi au centime d'abord");
eq(ownerPrice661(20000, "KRW"), { price: 20000, fee: 4000, total: 24000, currency: "KRW" }, "won à l'unité");
eq(ownerPrice661(1999, "JPY"), { price: 1999, fee: 400, total: 2399, currency: "JPY" }, "yen à l'unité (399,8 → 400)");
eq(ownerPrice661(0, "EUR"), null, "0 → rien");
eq(ownerPrice661(-3, "EUR"), null, "négatif → rien");
eq(ownerPrice661(null, "EUR"), null, "vide → rien");
eq(ownerPrice661(NaN, "EUR"), null, "NaN → rien");
eq(round661(0.125, "EUR"), 0.13, "demi-centime arrondi vers le haut");
eq(parseAmount661("12,5"), 12.5, "virgule française");
eq(parseAmount661(" 1 200 "), 1200, "espaces");
eq(parseAmount661(""), null, "vide");
eq(parseAmount661("abc"), null, "illisible");
ok(/20/.test(money661(20, "EUR", "fr")) && /€/.test(money661(20, "EUR", "fr")), "affichage 20 €");
ok(/12,50/.test(money661(12.5, "EUR", "fr")), "affichage 12,50 €");

// ── 2. champs envoyés ──
eq(fixedPriceFields661("", "EUR"), {}, "sans montant : rien (formulaire comme avant)");
eq(fixedPriceFields661("0", "EUR"), {}, "0 : rien");
eq(fixedPriceFields661("20", "EUR"), { budget: 20, ownerPriceFixed: true }, "20 → budget + ownerPriceFixed");
eq(fixedPriceFields661("12,5", "EUR"), { budget: 12.5, ownerPriceFixed: true }, "12,5 → 12.5");
eq(fixedPriceFields661("20000.4", "KRW"), { budget: 20000, ownerPriceFixed: true }, "won arrondi");

// ── 3. envoi réel (fonctions extraites de lib/api.ts) ──
const api = readFileSync(join(here, "..", "src", "lib", "api.ts"), "utf8");
const cut = (name) => { const s = api.indexOf(`export async function ${name}(`); const e = api.indexOf("\n}\n", s) + 3; assert.ok(s > 0, name); return api.slice(s, e); };
const dir = mkdtempSync(join(tmpdir(), "op661-"));
writeFileSync(join(dir, "send.ts"), `
export let last: { path: string; opts: { method: string; body: unknown } } | null = null;
async function request<T>(path: string, opts: { method: string; body: unknown }): Promise<T> { last = { path, opts }; return ({ post: { id: "p1" } } as unknown) as T; }
function postMeta(raw: unknown) { return raw; }
${cut("createPostWithMeta")}
${cut("createPostWithMediaMeta")}
`);
const send = await import(join(dir, "send.ts"));
const base = { body: "Garde de Rex", serviceTypes: ["house_sitting"], location: { city: "Paris" } };

await send.createPostWithMeta({ ...base, budget: 20, budgetCurrency: "EUR", ownerPriceFixed: true });
eq(send.last.path, "/posts", "JSON → /posts");
const js = JSON.parse(send.last.opts.body);
eq([js.budget, js.budgetCurrency, js.ownerPriceFixed], [20, "EUR", true], "JSON : montant + ownerPriceFixed");

await send.createPostWithMeta({ ...base });
ok(!("ownerPriceFixed" in JSON.parse(send.last.opts.body)), "JSON sans montant : pas de ownerPriceFixed");

const photo = new File([new Uint8Array([1, 2, 3])], "rex.jpg", { type: "image/jpeg" });
await send.createPostWithMediaMeta({ ...base, budget: 20, budgetCurrency: "EUR", ownerPriceFixed: true }, [photo]);
eq(send.last.path, "/posts/with-media", "photo → /posts/with-media");
const fd = send.last.opts.body;
eq([fd.get("budget"), fd.get("budgetCurrency"), fd.get("ownerPriceFixed")], ["20", "EUR", "true"], "multipart : montant + ownerPriceFixed=true");
ok(fd.getAll("photos").length === 1, "multipart : la photo part");

await send.createPostWithMediaMeta({ ...base, ownerPriceFixed: true }, [photo]);
eq(send.last.opts.body.get("ownerPriceFixed"), null, "multipart sans montant : pas de ownerPriceFixed");

console.log(`ownerPrice661 : ${n} tests OK`);
